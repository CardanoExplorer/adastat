import { shallowReactive } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { type Currency, activeCurrency } from '@/i18n/currency'
import { type ApiCursor, ApiError, type ApiResponse, requestApi } from '@/utils/api'
import {
  type FilterSettings,
  type Filters,
  type Limit,
  type SortSettings,
  type Sorting,
  type TabSettings,
  activeLimit,
  getActiveFilters,
  getActiveSorting,
  getActiveTabOrder,
  limitList,
  normalizeFilters,
  restoreFilters,
  restoreSorting,
  selectFilters,
  selectSorting,
} from '@/utils/settings'
import { acceptHttpTip } from '@/utils/socket'
import { recordSync } from '@/utils/sync'
import {
  type VoteDetails,
  type VoteReference,
  type VoteResult,
  type VoteSelection,
  getTransactionVote,
  readVoteReference,
} from '@/utils/votes'

export type PageState<Data = unknown, Row = unknown> = {
  // Prepared panel and pending panel; the requested tab is saved in visit parameters.
  tab?: string
  loadingTab?: string
  limit: Limit
  sorting?: Sorting
  filters?: Filters
  data?: Data
  dataCurrency?: Currency
  rows?: Row[]
  rowsSelection?: RowSelection
  animateRows?: boolean
  rowsCurrency?: Currency
  localRowsData?: LocalRowsData
  cursor?: ApiCursor
  pageCount?: number
  isLoadingMore?: boolean
  isLoadingRows?: boolean
  isLoadingLimit?: boolean
  sortHandling?: string
  filterHandling?: string
  errorCode?: number
  rowErrorCode?: number
  voteDetails?: VoteDetails & { scrollTop?: number }
  expandedRows?: Set<string>
}

export type PageSelection = { limit: Limit } | { sorting: Sorting } | { filters: Filters; filterHandling: string }
export type PageSelectionResult = { isCurrent: () => boolean }

export type PageRowUpdate<Row = unknown> = {
  row: Row
  key: string
  query: Record<string, string | number>
  apply: (rows: Row[]) => Row
  onError: (code: number) => void
}

export const numberedPage = (value: RouteLocationNormalizedLoaded['query']['page'] | undefined) => {
  if (value === undefined) {
    return 1
  }
  if (typeof value === 'string' && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value))) {
    return Number(value)
  }
}

type Part = 'main' | 'rows'
type RequestPart = Part | `row:${string}`

// Each response competes for main data and for the list or individual row it loads.
// List ownership outlives the request for deferred display effects.
const createRequestOwners = () => {
  type Operation = { controller: AbortController; parts: Set<RequestPart>; pending: boolean }
  const owners = new Map<RequestPart, Operation>()

  const cancel = (operation: Operation) => {
    operation.controller.abort()
    for (const part of operation.parts) {
      if (owners.get(part) === operation) {
        owners.delete(part)
      }
    }
  }

  return {
    isPending: () => [...owners.values()].some((operation) => operation.pending),
    start(parts: RequestPart[]) {
      const operation: Operation = { controller: new AbortController(), parts: new Set(parts), pending: true }
      for (const part of parts) {
        const previous = owners.get(part)
        if (previous) {
          previous.parts.delete(part)
          if (previous.parts.size === 0) {
            previous.controller.abort()
          }
        }
        owners.set(part, operation)
      }
      return {
        signal: operation.controller.signal,
        owns: (part: RequestPart) => owners.get(part) === operation && !operation.controller.signal.aborted,
        finish() {
          operation.pending = false
          for (const part of operation.parts) {
            if (part.startsWith('row:') && owners.get(part) === operation) {
              owners.delete(part)
              operation.parts.delete(part)
            }
          }
        },
        cancel: () => cancel(operation),
      }
    },
    cancelRowUpdates() {
      for (const [part, operation] of owners) {
        if (part.startsWith('row:')) {
          cancel(operation)
        }
      }
    },
    cancel() {
      for (const operation of new Set(owners.values())) {
        operation.controller.abort()
      }
      owners.clear()
    },
  }
}

type ItemFilterSettings = Omit<FilterSettings, 'storage'>
type LocalRows = {
  rows: (data: unknown) => unknown[]
  identity?: (data: unknown) => string
  // An omitted or empty field list makes the rows immutable for this item.
  compareFields?: readonly string[]
  sorting?: SortSettings & { sortRows: (rows: readonly unknown[], sorting: Sorting) => unknown[] }
}
// Keep the displayed source and its order together for Show more and cached history.
type LocalRowsData = { identity?: string; source: unknown[]; ordered: unknown[] }
type MainRequest = {
  point: string
  currency: boolean
  stopRefreshingWhen?: (data: unknown) => boolean
  localRows?: Record<string, LocalRows>
  tabs?: Record<
    string,
    {
      currency: boolean
      sorting?: SortSettings
      filters?: ItemFilterSettings | ((data: unknown) => ItemFilterSettings)
    }
  >
}

type ListRequest = {
  point: string
  query: Record<string, string | number>
  currency: { main: boolean; rows: boolean }
  sorting?: SortSettings
  filters?: FilterSettings
}

// Describe the standard portion actually fetched, including the selected column
// when several columns share an API sort field. Appends keep this selection.
type RowSelection = Pick<ListRequest, 'point' | 'query'> & { sortKey?: string; currency?: Currency }
type MissedUpdate = { acceptedRows?: RowSelection }
type RequestedUpdate = { missed: MissedUpdate; retainedRows?: RowSelection }

type RowPortion = Pick<ApiResponse, 'rows' | 'cursor'> & {
  selection?: RowSelection
  currency?: Currency
  localRowsData?: LocalRowsData
  animateRows?: boolean
}
type WaitForRender = (signal: AbortSignal) => Promise<void>
type PageUpdateContext = {
  afterModalClose: boolean
  canUpdate: () => boolean
  canReplaceRows: () => boolean
  animateRows: () => boolean
  // Recovery must reveal the normal view before starting its missing rows.
  waitForRender: WaitForRender
}
type ListLoadOptions = {
  selection?: PageSelection
  rowUpdate?: PageRowUpdate
  waitForRender?: WaitForRender
}

export type PageVisit = ReturnType<typeof createPageVisit>
let currentVisit: PageVisit | undefined
// Only revealed visits enter the LRU. A destination being prepared has its own
// state, so interrupted navigation cannot overwrite the covered page's snapshot.
const pageSnapshots = new Map<string, PageState>()
const snapshotLimit = 6
// Requests capture this record at dispatch. A newer missed block replaces it.
// Only unfinished updates survive navigation, independently of snapshot eviction.
const missedUpdates = new Map<string, MissedUpdate>()
type VisitParameters = {
  vote?: VoteReference
  tab?: string
  explicitTab?: boolean
  limit?: Limit
  sorting?: Sorting & { scope: string }
  filters?: { scope: string; values: Filters }
}
const visitParameters = new Map<string, VisitParameters>()

const saveVisitParameters = (id: string, parameters: VisitParameters) => {
  visitParameters.set(id, parameters)
  try {
    sessionStorage.setItem(`navigation.visit.${id}`, JSON.stringify(parameters))
  } catch {
    // Visit parameters remain restorable in this document even if storage fails.
  }
}

const readVisitParameters = (id: string) => {
  let parameters = visitParameters.get(id)
  if (parameters === undefined) {
    parameters = {}
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(`navigation.visit.${id}`) ?? 'null')
      if (typeof saved === 'object' && saved !== null) {
        if ('vote' in saved && typeof saved.vote === 'object' && saved.vote !== null) {
          const vote = saved.vote
          if ('txHash' in vote && 'txIndex' in vote) {
            parameters.vote = readVoteReference(vote.txHash, vote.txIndex)
          }
        }
        if ('tab' in saved && typeof saved.tab === 'string') {
          parameters.tab = saved.tab
          if ('explicitTab' in saved && typeof saved.explicitTab === 'boolean') {
            parameters.explicitTab = saved.explicitTab
          }
        }
        if ('limit' in saved) {
          parameters.limit = limitList.find((limit) => limit === saved.limit)
        }
        if ('sorting' in saved && typeof saved.sorting === 'object' && saved.sorting !== null) {
          const sorting = saved.sorting
          if (
            'scope' in sorting &&
            typeof sorting.scope === 'string' &&
            'key' in sorting &&
            typeof sorting.key === 'string' &&
            'dir' in sorting &&
            (sorting.dir === 'asc' || sorting.dir === 'desc')
          ) {
            parameters.sorting = { scope: sorting.scope, key: sorting.key, dir: sorting.dir }
          }
        }
        if ('filters' in saved && typeof saved.filters === 'object' && saved.filters !== null) {
          const filters = saved.filters
          if (
            'scope' in filters &&
            typeof filters.scope === 'string' &&
            'values' in filters &&
            typeof filters.values === 'object' &&
            filters.values !== null &&
            !Array.isArray(filters.values)
          ) {
            parameters.filters = {
              scope: filters.scope,
              values: Object.fromEntries(
                Object.entries(filters.values).filter((entry) => typeof entry[1] === 'string')
              ),
            }
          }
        }
      }
    } catch {
      // Missing or invalid visit parameters use the active application setting.
    }
    visitParameters.set(id, parameters)
  }
  return parameters
}

export const readVisitTab = (id: unknown, tabs: TabSettings) => {
  if (typeof id === 'string' && id.length > 0) {
    const { tab, explicitTab } = readVisitParameters(id)
    return explicitTab === false ? undefined : tabs.ids.find((id) => id === tab)
  }
}

export const readVisitVote = (id?: string) => {
  if (id) {
    const state = currentVisit?.id === id ? currentVisit.state : pageSnapshots.get(id)
    return { reference: readVisitParameters(id).vote, details: state?.voteDetails }
  }
}

const restoreVisitParameters = (id: string, route: RouteLocationNormalizedLoaded) => {
  const parameters = readVisitParameters(id)
  const { prepareData, tabs } = route.meta
  if (prepareData) {
    parameters.limit ??= activeLimit.value
    activeLimit.value = parameters.limit
  }
  if (tabs) {
    const fragment = route.hash.slice(1)
    if (tabs.ids.includes(fragment)) {
      parameters.tab = fragment
      parameters.explicitTab = true
    } else {
      // Older records could store an unrelated fragment as a tab or guess its default before main data arrived.
      if ((fragment && parameters.explicitTab === undefined) || !tabs.ids.includes(parameters.tab ?? '')) {
        parameters.tab = undefined
      }
      parameters.explicitTab = parameters.tab !== undefined && parameters.explicitTab === true
    }
  }
  saveVisitParameters(id, parameters)
  return parameters
}

// Compare the selected fields of a row and the JSON contents of each selected value.
const sameRowData = (a: unknown, b: unknown, fields?: readonly string[]): boolean => {
  if (a === b) {
    return true
  }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return false
  }
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>
  if (fields) {
    return fields.every((field) => sameRowData(left[field], right[field]))
  }
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((value, i) => sameRowData(value, b[i]))
  }
  const keys = Object.keys(left)
  return (
    !Array.isArray(b) &&
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && sameRowData(left[key], right[key]))
  )
}

const sameLocalRows = (previous: readonly unknown[], next: readonly unknown[], fields: readonly string[]) =>
  previous === next ||
  (previous.length === next.length && previous.every((row, i) => sameRowData(row, next[i], fields)))

const createPageVisit = (id: string, isRefresh: boolean, route: RouteLocationNormalizedLoaded) => {
  const { tabs } = route.meta
  const parameters = restoreVisitParameters(id, route)
  const retained = pageSnapshots.get(id)
  const snapshot = isRefresh ? undefined : retained
  // During replacement the retained rows still belong to the previous criteria.
  // An interrupted append, in contrast, keeps its already displayed portions.
  const hasRows = snapshot?.rows !== undefined && !snapshot.isLoadingRows && snapshot.tab === parameters.tab
  const state = shallowReactive<PageState>({
    voteDetails: retained?.voteDetails,
    expandedRows: retained?.expandedRows,
    tab: hasRows ? parameters.tab : undefined,
    data: snapshot?.data,
    dataCurrency: snapshot?.dataCurrency,
    errorCode: snapshot?.errorCode,
    rows: hasRows ? snapshot.rows : undefined,
    rowsSelection: hasRows ? snapshot.rowsSelection : undefined,
    rowsCurrency: hasRows ? snapshot.rowsCurrency : undefined,
    localRowsData: hasRows ? snapshot.localRowsData : undefined,
    cursor: hasRows ? snapshot.cursor : undefined,
    rowErrorCode: snapshot?.isLoadingRows ? undefined : snapshot?.rowErrorCode,
    limit: parameters.limit ?? activeLimit.value,
    pageCount: hasRows ? snapshot.pageCount : 1,
    isLoadingMore: false,
  })
  const requests = createRequestOwners()
  // Only initial data preparation gates the visit's display. Later table operations
  // keep their own loading state and request ownership without extending this promise.
  let initialPreparation: Promise<PageState> | undefined
  let preparedCurrency: Currency | undefined
  let mainPrepared = false
  let mainRequest: MainRequest | undefined
  let refreshStopped = false
  let listRequest: ListRequest | undefined
  let tabPreparation: Promise<PageState> | undefined
  let preparedRowsCurrency: Currency | undefined
  // Keep the last row owner after completion: a tab change also invalidates its
  // deferred display effects, including a tab that needs no replacement request.
  let rowRequest: (ReturnType<typeof requests.start> & PageSelectionResult) | undefined
  let automaticRequest: (ReturnType<typeof requests.start> & { afterModalClose: boolean }) | undefined
  // Every restored visit fetches main data again. Its rows can come from the snapshot.
  let acceptedMainUpdate: MissedUpdate | undefined
  // Pending rows are never part of the displayed state or its history snapshot.
  let pendingRows: RowPortion | undefined
  let active = true
  let voteRequest: { controller: AbortController; result: Promise<VoteResult> } | undefined

  const prepareVote = (): VoteResult | Promise<VoteResult> => {
    if (state.voteDetails) {
      return state.voteDetails
    }
    const vote = parameters.vote
    if (!vote) {
      return { error: 'restore' }
    }
    if (voteRequest) {
      return voteRequest.result
    }

    const accept = (data: unknown) => {
      // The row may have supplied these details while its transaction was loading.
      if (state.voteDetails) {
        return state.voteDetails
      }
      const result = getTransactionVote(data, vote.txIndex)
      if (!('error' in result)) {
        state.voteDetails = result
      }
      return result
    }
    const point = `transactions/${vote.txHash}`
    const sameTransaction = mainRequest?.point.toLowerCase() === point
    if (sameTransaction && mainPrepared && !state.errorCode && state.data) {
      return accept(state.data)
    }

    const controller = new AbortController()
    const transaction =
      sameTransaction && !mainPrepared && initialPreparation
        ? initialPreparation.then(({ data, errorCode }) => {
            if (errorCode) {
              throw new ApiError(errorCode)
            }
            return data
          })
        : requestApi(point, {}, activeCurrency.value, controller.signal).then(({ data }) => data)
    const result = transaction
      .then((data) => {
        controller.signal.throwIfAborted()
        return accept(data)
      })
      .catch((error: unknown) => ({ error: error instanceof ApiError ? error.code : 500 }))
      .finally(() => {
        if (voteRequest?.controller === controller) {
          voteRequest = undefined
        }
      })
    voteRequest = { controller, result }
    return result
  }

  const cancelAutomaticUpdate = () => {
    if (automaticRequest) {
      if (automaticRequest.owns('rows')) {
        state.isLoadingRows = false
      }
      automaticRequest.cancel()
      automaticRequest = undefined
    }
  }

  const discardPendingRows = () => {
    if (pendingRows?.localRowsData) {
      // A manual append may discard the final complete main response for these rows.
      refreshStopped = false
    }
    pendingRows = undefined
  }

  const replaceRows = (portion: RowPortion, pageCount = 1) => {
    state.animateRows = portion.animateRows
    state.rowsSelection = portion.selection
    state.localRowsData = portion.localRowsData
    if (portion.localRowsData) {
      const { ordered } = portion.localRowsData
      state.rows = ordered.slice(0, state.limit * pageCount)
      state.cursor = { after: state.rows.length, next: state.rows.length < ordered.length }
    } else {
      state.rows = portion.rows
      state.cursor = portion.cursor
    }
    state.rowsCurrency = portion.currency
    state.pageCount = pageCount
    state.rowErrorCode = undefined
    pendingRows = undefined
    // An initial panel becomes ready when its successful portion is displayed,
    // including a portion that was previously pending.
    if (mainRequest && state.tab === undefined && state.rows !== undefined) {
      state.tab = parameters.tab
    }
  }

  const acceptRows = (portion: RowPortion, display: boolean, update?: MissedUpdate) => {
    if (display) {
      replaceRows(portion)
    } else {
      pendingRows = portion
    }
    if (update && portion.selection) {
      update.acceptedRows = portion.selection
    }
  }

  const getTabRowsSettings = (tab: string | undefined) => {
    const settings = mainRequest?.tabs
    if (tab && settings && Object.hasOwn(settings, tab)) {
      return settings[tab]
    }
  }

  const getLocalRows = (tab = state.data === undefined ? parameters.tab : (state.loadingTab ?? state.tab)) => {
    const rows = mainRequest?.localRows
    if (tab && rows && Object.hasOwn(rows, tab)) {
      return rows[tab]
    }
  }

  const prepareLocalRows = (settings: LocalRows, update?: PageUpdateContext) => {
    if (state.data === undefined || state.errorCode) {
      return
    }
    const identity = settings.identity?.(state.data)
    const displayed = state.localRowsData
    const sameItem = displayed && displayed.identity === identity
    const fields = settings.compareFields ?? []
    const source = sameItem && fields.length === 0 ? displayed.source : settings.rows(state.data)
    if (sameItem && sameLocalRows(displayed.source, source, fields)) {
      state.rowsCurrency = state.dataCurrency
      pendingRows = undefined
      return
    }

    const sameContext = sameItem && state.rowsCurrency === state.dataCurrency
    if (sameContext && pendingRows?.localRowsData && sameLocalRows(pendingRows.localRowsData.source, source, fields)) {
      acceptRows(pendingRows, update?.canReplaceRows() === true)
      return
    }
    state.sorting = prepareSorting(settings.sorting)
    const ordered = settings.sorting && state.sorting ? settings.sorting.sortRows(source, state.sorting) : source
    const portion = {
      localRowsData: { identity, source, ordered },
      currency: state.dataCurrency,
      animateRows: update?.animateRows(),
    }
    if (sameContext) {
      // On history entry visibility is checked after the saved scroll has been restored.
      acceptRows(portion, update?.canReplaceRows() === true)
    } else {
      replaceRows(portion)
    }
    saveVisitParameters(id, parameters)
  }

  const acceptMain = (
    data: unknown,
    currency: Currency | undefined,
    requested: RequestedUpdate | undefined,
    update?: PageUpdateContext
  ) => {
    refreshStopped = mainRequest?.stopRefreshingWhen?.(data) === true
    state.data = data
    state.dataCurrency = currency
    state.errorCode = undefined
    visit.selectTab()
    const localRows = getLocalRows()
    if (localRows) {
      prepareLocalRows(localRows, update)
    }
    acceptedMainUpdate = requested?.missed
    if (requested?.retainedRows && requested.retainedRows === state.rowsSelection) {
      requested.missed.acceptedRows = requested.retainedRows
    }
  }

  const getRowsRequest = (
    tab = state.data === undefined ? parameters.tab : (state.loadingTab ?? state.tab)
  ): ListRequest | undefined => {
    if (mainRequest) {
      const settings = getTabRowsSettings(tab)
      if (tab && settings) {
        const filters =
          typeof settings.filters === 'function'
            ? state.data === undefined
              ? undefined
              : settings.filters(state.data)
            : settings.filters
        return {
          point: mainRequest.point,
          query: { rows: tab },
          currency: { main: mainRequest.currency, rows: settings.currency },
          sorting: settings.sorting,
          filters: filters ? { ...filters, storage: 'session' } : undefined,
        }
      }
    } else {
      return listRequest
    }
  }

  const prepareSorting = (settings: SortSettings | undefined) => {
    if (settings) {
      const { scope, keyMap } = settings
      const saved = parameters.sorting
      const sorting =
        saved?.scope === scope && Object.hasOwn(keyMap, saved.key)
          ? { key: saved.key, dir: saved.dir }
          : getActiveSorting(settings)
      restoreSorting(scope, sorting)
      parameters.sorting = { scope, ...sorting }
      return sorting
    }
  }

  const prepareFilters = (settings: FilterSettings | undefined) => {
    if (settings) {
      const { scope } = settings
      const saved = parameters.filters
      const filters = saved?.scope === scope ? normalizeFilters(settings, saved.values) : getActiveFilters(settings)
      restoreFilters(scope, filters)
      parameters.filters = { scope, values: filters }
      return filters
    }
  }

  const selectionQuery = ({ query, sorting, filters }: ListRequest) => {
    const selected = parameters.sorting
    const selectedQuery: ListRequest['query'] = {
      ...query,
      ...(filters?.scope === parameters.filters?.scope ? parameters.filters?.values : undefined),
      limit: state.limit,
      ...(sorting && selected?.scope === sorting.scope
        ? { sort: sorting.keyMap[selected.key]!, dir: selected.dir }
        : {}),
    }
    if (selectedQuery.page === 1) {
      delete selectedQuery.page
    }
    return selectedQuery
  }

  const getRowSelection = (request: ListRequest, query = selectionQuery(request)): RowSelection => ({
    point: request.point,
    query,
    sortKey: request.sorting?.scope === parameters.sorting?.scope ? parameters.sorting?.key : undefined,
    currency: request.currency.rows ? activeCurrency.value : undefined,
  })

  const matchesSelection = (selection: RowSelection | undefined, request: ListRequest) =>
    selection !== undefined && sameRowData(selection, getRowSelection(request))

  const hasCompatibleRows = (request: ListRequest) =>
    state.rows !== undefined && matchesSelection(state.rowsSelection, request)

  const captureUpdate = (): RequestedUpdate | undefined => {
    const missed = missedUpdates.get(id)
    if (missed) {
      // Recovery can reuse a matching portion already present when it starts.
      // A late response from before the block must still satisfy its own freshness check.
      const request = state.errorCode !== undefined ? getRowsRequest() : undefined
      return { missed, retainedRows: request && hasCompatibleRows(request) ? state.rowsSelection : undefined }
    }
  }

  const completeMissedUpdate = () => {
    const missed = missedUpdates.get(id)
    if (!active || !missed || acceptedMainUpdate !== missed || requests.isPending() || state.errorCode !== undefined) {
      return
    }
    if ((mainRequest?.currency ?? listRequest?.currency.main) && state.dataCurrency !== activeCurrency.value) {
      return
    }
    const request = getRowsRequest()
    if (request) {
      const rows = missed.acceptedRows
      if ((rows !== state.rowsSelection && rows !== pendingRows?.selection) || !matchesSelection(rows, request)) {
        return
      }
    }
    missedUpdates.delete(id)
  }

  const loadList = async (
    request: ListRequest,
    mode: 'initial' | 'main' | 'replace' | 'append' | 'rows' | 'tab' | 'row' = 'initial',
    { selection, rowUpdate, waitForRender }: ListLoadOptions = {}
  ) => {
    // Manual work supersedes the entire automatic cycle, even a main-only load.
    // Discard pending results at request start, regardless of its eventual outcome.
    cancelAutomaticUpdate()
    discardPendingRows()
    const { point, query, currency: dependencies, sorting, filters } = request
    const withRows = mode !== 'main'
    const append = mode === 'append'
    const loadsList = withRows && !rowUpdate
    const firstPortion = loadsList && !append ? getRowSelection(request, query) : undefined
    if (firstPortion) {
      requests.cancelRowUpdates()
    }
    const rowPart: RequestPart = rowUpdate ? `row:${rowUpdate.key}` : 'rows'
    const operation = requests.start(withRows ? ['main', rowPart] : ['main'])
    const currency = activeCurrency.value
    const owns = (part: Part) =>
      operation.owns(part === 'rows' ? rowPart : part) && (!dependencies[part] || currency === activeCurrency.value)
    const targetTab = state.loadingTab
    const targetSorting =
      sorting && parameters.sorting?.scope === sorting.scope
        ? { key: parameters.sorting.key, dir: parameters.sorting.dir }
        : undefined
    const targetFilters = filters?.scope === parameters.filters?.scope ? parameters.filters?.values : undefined
    if (loadsList) {
      rowRequest = { ...operation, isCurrent: () => owns('rows') }
      state.isLoadingMore = append
      state.isLoadingRows = mode === 'replace' || mode === 'rows' || mode === 'tab'
      state.isLoadingLimit = selection && 'limit' in selection
      state.sortHandling = selection && 'sorting' in selection ? selection.sorting.key : undefined
      state.filterHandling = selection && 'filters' in selection ? selection.filterHandling : undefined
    }

    const accept = (response: ApiResponse, requested: RequestedUpdate | undefined) => {
      let accepted = false
      if (owns('main')) {
        acceptMain(response.data, dependencies.main ? currency : undefined, requested)
        accepted = true
      }
      if (withRows && owns('rows')) {
        if (rowUpdate) {
          // Nested continuation replaces only its owning row. Its response cursor
          // belongs to that subset, not to the displayed list of groups.
          state.rows = state.rows?.map((row) => (row === rowUpdate.row ? rowUpdate.apply(response.rows ?? []) : row))
        } else if (append) {
          state.animateRows = undefined
          if (response.rows?.length) {
            state.rows = [...(state.rows ?? []), ...response.rows]
            state.pageCount = (state.pageCount ?? 1) + 1
          }
          state.cursor = response.cursor
          state.rowsCurrency = dependencies.rows ? currency : undefined
          state.rowErrorCode = undefined
        } else {
          acceptRows(
            {
              rows: response.rows,
              cursor: response.cursor,
              selection: Array.isArray(response.rows) ? firstPortion : undefined,
              currency: dependencies.rows ? currency : undefined,
            },
            true,
            requested?.missed
          )
        }
        accepted = true
      }
      if (accepted) {
        acceptHttpTip(response.tip, currency)
        recordSync()
      }
    }

    try {
      if (waitForRender) {
        await waitForRender(operation.signal)
        if (operation.owns('rows') && state.errorCode !== undefined) {
          // A newer main-only request failed before dispatch. The next recovery owns the first portion.
          operation.cancel()
          tabPreparation = undefined
          state.loadingTab = undefined
          state.isLoadingRows = false
          return state
        }
      }
      const requested = captureUpdate()
      const response = await requestApi(point, query, currency, operation.signal)
      accept(response, requested)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 500
      if (rowUpdate) {
        if (owns('rows')) {
          rowUpdate.onError(code)
        }
      } else if (append || mode === 'replace' || mode === 'rows' || mode === 'tab') {
        // The existing list remains usable. Cancellation has already revoked
        // ownership and must not turn into a table error or a fallback.
        if (owns('rows')) {
          if (!append) {
            replaceRows({})
          }
          state.rowErrorCode = code
        }
      } else {
        operation.signal.throwIfAborted()
        if (mode === 'main' || code === 404) {
          if (owns('main')) {
            state.errorCode = code
          }
        } else {
          if (owns('rows')) {
            replaceRows({})
            state.rowErrorCode = code
          }
          if (owns('main')) {
            // A foreground visit needs main data. Omit every row parameter and give
            // this single fallback its own HTTP deadline, within the same ownership.
            try {
              const fallbackCurrency = activeCurrency.value
              const requested = captureUpdate()
              const response = await requestApi(point, {}, fallbackCurrency, operation.signal)
              // The fallback may start after an independent currency change.
              if (operation.owns('main')) {
                acceptMain(response.data, dependencies.main ? fallbackCurrency : undefined, requested)
                acceptHttpTip(response.tip, fallbackCurrency)
                recordSync()
              }
            } catch (fallbackError) {
              operation.signal.throwIfAborted()
              if (operation.owns('main')) {
                state.errorCode = fallbackError instanceof ApiError ? fallbackError.code : 500
              }
            }
          }
        }
      }
    } finally {
      if (operation.owns('rows')) {
        if (mode === 'tab') {
          state.tab = targetTab
          state.sorting = targetSorting
          state.filters = targetFilters
          state.loadingTab = undefined
        }
        state.isLoadingMore = false
        state.isLoadingRows = false
        state.isLoadingLimit = false
        state.sortHandling = undefined
        state.filterHandling = undefined
      }
      operation.finish()
      completeMissedUpdate()
    }
    return state
  }

  const prepareTabRows = (request: ListRequest, waitForRender?: WaitForRender) => {
    preparedRowsCurrency = activeCurrency.value
    if (state.tab === undefined) {
      state.loadingTab = parameters.tab
      state.rowErrorCode = undefined
    }
    if (state.loadingTab !== undefined || !hasCompatibleRows(request)) {
      const mode = state.loadingTab !== undefined ? 'tab' : 'rows'
      tabPreparation = loadList({ ...request, query: selectionQuery(request) }, mode, { waitForRender })
    } else {
      tabPreparation = Promise.resolve(state)
    }
    return tabPreparation
  }

  const refresh = async (update: PageUpdateContext, newBlock: boolean) => {
    const { canUpdate, canReplaceRows, waitForRender } = update
    const request: ListRequest | undefined = mainRequest
      ? { point: mainRequest.point, query: {}, currency: { main: mainRequest.currency, rows: false } }
      : listRequest
    if ((!newBlock && !missedUpdates.has(id)) || !active || !request || requests.isPending() || automaticRequest) {
      return
    }
    const recovering = state.errorCode !== undefined
    if (!recovering && refreshStopped) {
      return
    }
    const operation = { ...requests.start(['main', 'rows']), afterModalClose: update.afterModalClose }
    automaticRequest = operation
    let loadingListRows = false

    const load = async (request: ListRequest, target: Part) => {
      const { point, query, currency: dependencies } = request
      const withRows = target === 'rows' || (!mainRequest && !recovering)
      const currency = activeCurrency.value
      const owns = (part: Part) => operation.owns(part) && (!dependencies[part] || currency === activeCurrency.value)
      const selection = withRows ? getRowSelection(request) : undefined
      const requested = captureUpdate()
      const response = await requestApi(point, selection?.query ?? {}, currency, operation.signal).catch(
        (error: unknown) => {
          if (target === 'main' && error instanceof ApiError && error.code === 404 && owns('main')) {
            state.errorCode = error.code
          }
          throw error
        }
      )
      let accepted = false
      if (owns('main')) {
        acceptMain(response.data, dependencies.main ? currency : undefined, requested, update)
        accepted = true
      }
      if (
        selection &&
        Array.isArray(response.rows) &&
        owns('rows') &&
        (!mainRequest || query.rows === (state.loadingTab ?? state.tab))
      ) {
        const portion = {
          rows: response.rows,
          cursor: response.cursor,
          selection,
          currency: dependencies.rows ? currency : undefined,
          animateRows: update.animateRows(),
        }
        acceptRows(portion, canReplaceRows(), requested?.missed)
        accepted = true
      }
      if (accepted) {
        acceptHttpTip(response.tip, currency)
        recordSync()
      }
      return accepted
    }

    try {
      const accepted = await load(request, 'main')
      if (accepted && (mainRequest || recovering) && operation.owns('rows') && state.data && !state.errorCode) {
        const rowsRequest = getRowsRequest()
        // Recovery can reveal an already loaded, expanded tab.
        if (rowsRequest && (!recovering || !hasCompatibleRows(rowsRequest))) {
          // The pilots have no reliable main-data revision for all row contents.
          // Fetch each allowed block, including after cached history restoration.
          if (mainRequest) {
            state.sorting = prepareSorting(rowsRequest.sorting)
            state.filters = prepareFilters(rowsRequest.filters)
            saveVisitParameters(id, parameters)
            if (recovering || (state.tab === undefined && !hasCompatibleRows(rowsRequest))) {
              // Give the tab its own request before yielding to render or modal navigation.
              replaceRows({})
              await prepareTabRows(rowsRequest, waitForRender)
              return
            }
          } else {
            loadingListRows = true
            state.isLoadingRows = true
            state.rowErrorCode = undefined
          }
          await waitForRender(operation.signal)
          if (operation.owns('rows') && canUpdate()) {
            await load(rowsRequest, 'rows')
          }
        }
      }
    } catch (error) {
      // Only a required first portion has a visible row-loading/error state.
      if (loadingListRows && operation.owns('rows')) {
        state.rowErrorCode = error instanceof ApiError ? error.code : 500
      }
    } finally {
      if (loadingListRows && operation.owns('rows')) {
        state.isLoadingRows = false
      }
      operation.finish()
      completeMissedUpdate()
      if (automaticRequest === operation) {
        automaticRequest = undefined
      }
    }
  }

  const visit = {
    id,
    state,
    prepareVote,
    selectVote({ txHash, txIndex, details }: VoteSelection) {
      if (parameters.vote?.txHash !== txHash || parameters.vote.txIndex !== txIndex) {
        voteRequest?.controller.abort()
        voteRequest = undefined
        state.voteDetails = undefined
      }
      const selected = details ?? state.voteDetails
      if (selected) {
        // A new opening starts at the top, including another click on the same row.
        state.voteDetails = { ...selected, scrollTop: 0 }
      }
      parameters.vote = { txHash, txIndex }
      saveVisitParameters(id, parameters)
    },
    selectTab(choice?: string) {
      if (active && tabs) {
        const order = getActiveTabOrder(tabs, state.data)
        const previous = parameters.tab
        if (choice !== undefined) {
          if (!tabs.ids.includes(choice) || choice === previous) {
            return
          }
          cancelAutomaticUpdate()
          parameters.tab = choice
          parameters.explicitTab = true
        } else if (!parameters.explicitTab && !order.includes(previous ?? '')) {
          parameters.tab = order[0]
        }
        if (parameters.tab !== previous) {
          saveVisitParameters(id, parameters)
        }

        // An explicit request may remain in history even when the item has no such panel.
        const tab = order.find((id) => id === parameters.tab)
        if (tab === (state.loadingTab ?? state.tab)) {
          return
        }
        state.localRowsData = undefined
        discardPendingRows()
        rowRequest?.cancel()
        requests.cancelRowUpdates()
        rowRequest = undefined
        tabPreparation = undefined
        preparedRowsCurrency = undefined
        state.loadingTab = getTabRowsSettings(tab) ? tab : undefined
        if (choice === undefined || state.loadingTab === undefined) {
          replaceRows({})
          state.tab = state.loadingTab ? undefined : tab
          state.sorting = undefined
          state.filters = undefined
        }
        state.isLoadingRows = false
        state.isLoadingMore = false
        state.sortHandling = undefined
        state.filterHandling = undefined
        if (state.loadingTab === undefined) {
          completeMissedUpdate()
        }
      }
    },
    refresh,
    get canRestoreHistoryScroll() {
      const previous = pageSnapshots.get(id)
      if (state.errorCode !== undefined || state.loadingTab !== undefined || (previous && previous.tab !== state.tab)) {
        return false
      }
      if (listRequest || getTabRowsSettings(state.tab) || getLocalRows(state.tab)) {
        // The previous displayed snapshot is still retained until this visit is revealed.
        return state.rows !== undefined && state.rows === previous?.rows && previous.errorCode === undefined
      }
      // Main data also resolves an unavailable requested tab to its finished "Tab not found" panel.
      return true
    },
    get hasPageRequest() {
      return mainRequest !== undefined || listRequest !== undefined
    },
    get currency() {
      return mainRequest
        ? { main: mainRequest.currency, rows: getRowsRequest()?.currency.rows ?? false }
        : listRequest?.currency
    },
    pauseUpdates(newBlock = false) {
      if ((newBlock || automaticRequest) && (!refreshStopped || state.errorCode !== undefined)) {
        missedUpdates.set(id, {})
      }
      cancelAutomaticUpdate()
    },
    applyPendingRows(canReplaceRows: () => boolean) {
      if (
        active &&
        pendingRows &&
        !automaticRequest?.afterModalClose &&
        !state.errorCode &&
        (pendingRows.currency === undefined || pendingRows.currency === activeCurrency.value) &&
        canReplaceRows()
      ) {
        const request = getRowsRequest()
        if (!pendingRows.selection || (request && matchesSelection(pendingRows.selection, request))) {
          replaceRows(pendingRows)
        }
      }
    },
    prepareMain(request: MainRequest) {
      if (!active) {
        return Promise.reject(new DOMException('Visit superseded', 'AbortError'))
      }
      mainRequest = request
      if (initialPreparation === undefined) {
        // Restore the visit's scope even if its page module or dictionary fails.
        const rows = getRowsRequest(parameters.tab)
        state.sorting = prepareSorting(getLocalRows(parameters.tab)?.sorting ?? rows?.sorting)
        state.filters = prepareFilters(rows?.filters)
        saveVisitParameters(id, parameters)
      }
      if (initialPreparation === undefined || (request.currency && preparedCurrency !== activeCurrency.value)) {
        const initial = initialPreparation === undefined
        mainPrepared = false
        preparedCurrency = activeCurrency.value
        initialPreparation = loadList(
          { point: request.point, query: {}, currency: { main: request.currency, rows: false } },
          'main'
        ).then((state) => {
          if (initial && active) {
            // Some item scopes need the API's canonical ID, shared by its URL aliases.
            state.filters = prepareFilters(getRowsRequest()?.filters)
            saveVisitParameters(id, parameters)
          }
          mainPrepared = true
          return state
        })
      }
      return initialPreparation
    },
    prepareRows() {
      if (active && mainRequest && automaticRequest) {
        return Promise.resolve(state)
      }
      const localRows = getLocalRows()
      if (active && localRows) {
        if (!state.localRowsData) {
          prepareLocalRows(localRows)
        }
        return Promise.resolve(state)
      }
      const request = getRowsRequest()
      if (active && mainRequest && tabPreparation === undefined) {
        const sorting = prepareSorting(request?.sorting)
        const filters = prepareFilters(request?.filters)
        if (state.loadingTab === undefined) {
          state.sorting = sorting
          state.filters = filters
        }
        saveVisitParameters(id, parameters)
      }
      if (active && mainRequest && mainPrepared && state.data && !state.errorCode && request) {
        if (request.currency.rows && preparedRowsCurrency !== activeCurrency.value) {
          tabPreparation = undefined
          if (state.loadingTab === undefined && state.rowsCurrency !== activeCurrency.value) {
            replaceRows({})
          }
        }
        if (tabPreparation === undefined) {
          if (state.loadingTab === undefined && !hasCompatibleRows(request)) {
            replaceRows({})
            state.tab = undefined
          }
          return prepareTabRows(request)
        }
        return tabPreparation
      }
      return Promise.resolve(state)
    },
    prepareList(request: ListRequest) {
      if (!active) {
        return Promise.reject(new DOMException('Visit superseded', 'AbortError'))
      }
      if (initialPreparation === undefined) {
        listRequest = request
        if (request.sorting) {
          state.sorting = prepareSorting(request.sorting)
        }
        state.filters = prepareFilters(request.filters)
        saveVisitParameters(id, parameters)
      }
      if (initialPreparation === undefined || preparedCurrency !== activeCurrency.value) {
        const initial = initialPreparation === undefined
        preparedCurrency = activeCurrency.value
        const refreshRows =
          (request.currency.rows && state.rowsCurrency !== preparedCurrency) ||
          (initial && state.rows !== undefined && !hasCompatibleRows(request))
        const refreshMain = request.currency.main && state.dataCurrency !== preparedCurrency
        if (refreshRows) {
          replaceRows({})
        }
        if (initial || refreshMain || refreshRows) {
          // Currency-only row replacement can reveal the reused main data while
          // its single foreground request continues in the table area.
          if (!initial && !refreshMain && mainPrepared && state.data && !state.errorCode) {
            void loadList({ ...request, query: selectionQuery(request) }, 'rows')
            initialPreparation = Promise.resolve(state)
          } else {
            initialPreparation = (
              state.rows === undefined
                ? loadList({ ...request, query: selectionQuery(request) })
                : loadList({ ...request, query: {} }, 'main')
            ).then((state) => {
              mainPrepared = true
              return state
            })
          }
        }
      }
      return initialPreparation!
    },
    selectSort(key: string) {
      const settings = getLocalRows()?.sorting ?? getRowsRequest()?.sorting
      if (active && settings && state.sorting && Object.hasOwn(settings.keyMap, key)) {
        const sorting: Sorting = {
          key,
          dir: key === state.sorting.key ? (state.sorting.dir === 'asc' ? 'desc' : 'asc') : state.sorting.dir,
        }
        // Save the explicit choice before a possible page reset creates a new visit.
        selectSorting(settings.scope, sorting)
        return sorting
      }
    },
    selectFilter(key: string, value: string) {
      const settings = getRowsRequest()?.filters
      if (
        active &&
        settings &&
        state.filters &&
        (key === '' ||
          (Object.hasOwn(settings.options, key) && (value === '' || settings.options[key]!.includes(value))))
      ) {
        const filters: Filters = key === '' ? {} : { ...state.filters }
        if (key && value) {
          filters[key] = value
        } else {
          delete filters[key]
        }
        // Persist even a repeated explicit choice, without issuing a redundant request.
        selectFilters(settings, filters)
        if (
          Object.keys(filters).length !== Object.keys(state.filters).length ||
          Object.entries(filters).some(([name, selected]) => state.filters?.[name] !== selected)
        ) {
          return filters
        }
      }
    },
    async changeSelection(selection: PageSelection): Promise<PageSelectionResult | undefined> {
      const request = getRowsRequest()
      const localRows = getLocalRows()
      if (active && (request || localRows)) {
        const sorting = localRows?.sorting ?? request?.sorting
        if ('limit' in selection) {
          state.limit = selection.limit
          parameters.limit = selection.limit
        } else if ('sorting' in selection && sorting) {
          state.sorting = selection.sorting
          parameters.sorting = { scope: sorting.scope, ...selection.sorting }
        } else if ('filters' in selection && request?.filters) {
          state.filters = selection.filters
          parameters.filters = { scope: request.filters.scope, values: selection.filters }
        }
        if (localRows) {
          cancelAutomaticUpdate()
          state.localRowsData = undefined
          prepareLocalRows(localRows)
          const rows = state.rows
          return { isCurrent: () => active && state.rows === rows }
        }
        saveVisitParameters(id, parameters)
      }
      if (active && request) {
        if (listRequest) {
          listRequest = { ...listRequest, query: { ...listRequest.query, page: 1 } }
        }
        // Every sort activation replaces the list, including columns sharing an API key.
        const loading = loadList({ ...request, query: selectionQuery(listRequest ?? request) }, 'replace', {
          selection,
        })
        const operation = rowRequest
        await loading
        return operation
      }
    },
    async loadRow(update: PageRowUpdate) {
      const request = getRowsRequest()
      if (
        active &&
        request &&
        state.data &&
        !state.errorCode &&
        !state.isLoadingRows &&
        state.loadingTab === undefined &&
        state.rows?.includes(update.row)
      ) {
        const query = { ...selectionQuery(request), ...update.query }
        delete query.page
        await loadList({ ...request, query }, 'row', { rowUpdate: update })
      }
    },
    async loadMore() {
      if (active && state.localRowsData && !state.loadingTab && !state.errorCode && state.cursor?.next) {
        cancelAutomaticUpdate()
        discardPendingRows()
        replaceRows({ localRowsData: state.localRowsData, currency: state.rowsCurrency }, (state.pageCount ?? 1) + 1)
        return
      }
      const request = getRowsRequest()
      if (
        active &&
        state.loadingTab === undefined &&
        state.data &&
        state.rows &&
        state.cursor?.next &&
        !state.errorCode &&
        !state.isLoadingMore &&
        !state.isLoadingRows &&
        request
      ) {
        const query: Record<string, string | number> = {
          ...selectionQuery(request),
          after: state.cursor.after,
        }
        // Continuation belongs to the displayed rows, independently of the URL's page number.
        delete query.page
        await loadList({ ...request, query }, 'append')
      }
    },
    notFound() {
      state.errorCode = 404
      return Promise.resolve(state)
    },
    cancel() {
      active = false
      pendingRows = undefined
      voteRequest?.controller.abort()
      requests.cancel()
    },
  }
  if (!route.meta.prepareData) {
    visit.selectTab()
  }
  return visit
}

export const preparePageVisit = (id: string, refresh: boolean, route: RouteLocationNormalizedLoaded) => {
  if (currentVisit?.id !== id || refresh) {
    currentVisit?.cancel()
    currentVisit = createPageVisit(id, refresh, route)
  }
  return currentVisit
}

export const retainPageVisit = (id: string) => {
  if (currentVisit?.id === id) {
    // Keep the live displayed state: later selections and appends update this
    // visit only. A restoration copies it before starting its fresh main request.
    pageSnapshots.delete(id)
    pageSnapshots.set(id, currentVisit.state)
    if (pageSnapshots.size > snapshotLimit) {
      pageSnapshots.delete(pageSnapshots.keys().next().value!)
    }
  }
}

export const getPageCurrencyDependencies = () => currentVisit?.currency

export const selectPageTab = (state: PageState, tab: string) => {
  if (currentVisit?.state === state) {
    currentVisit.selectTab(tab)
  }
}

export const preparePageRows = (state: PageState) =>
  currentVisit?.state === state ? currentVisit.prepareRows() : Promise.resolve()

export const toggleExpandedRow = (state: PageState, key: string) => {
  const expanded = (state.expandedRows ??= shallowReactive(new Set<string>()))
  if (expanded.has(key)) {
    expanded.delete(key)
  } else {
    expanded.add(key)
  }
}

export const loadMoreRows = async (state: PageState) => {
  // A retained view must never append to the newer visit, even at the same URL.
  if (currentVisit?.state === state) {
    await currentVisit.loadMore()
  }
}

export const updatePageRow = async <Row>(state: PageState<unknown, Row>, update: PageRowUpdate<Row>) => {
  if (currentVisit?.state === state) {
    await currentVisit.loadRow({ ...update, apply: (rows) => update.apply(rows as Row[]) })
  }
}

export const selectPageSort = (state: PageState, key: string) => {
  if (currentVisit?.state === state) {
    return currentVisit.selectSort(key)
  }
}

export const selectPageFilter = (state: PageState, key: string, value: string) => {
  if (currentVisit?.state === state) {
    return currentVisit.selectFilter(key, value)
  }
}

export const changePageSelection = async (state: PageState, selection: PageSelection) => {
  if (currentVisit?.state === state) {
    return currentVisit.changeSelection(selection)
  }
}

export const getCurrentPageVisit = () => currentVisit

export const stopPageRequests = () => {
  currentVisit?.cancel()
  currentVisit = undefined
  pageSnapshots.clear()
  missedUpdates.clear()
}
