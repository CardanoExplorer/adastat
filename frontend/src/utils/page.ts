import { shallowReactive } from 'vue'

import { activeCurrency } from '@/i18n/currency'
import { ApiError, requestApi } from '@/utils/api'
import type { ApiCursor, ApiResponse } from '@/utils/api'
import { activeLimit, getActiveSorting, limitList, restoreSorting, selectSorting } from '@/utils/settings'
import type { Limit, SortSettings, Sorting } from '@/utils/settings'
import { acceptHttpTip } from '@/utils/socket'
import { recordSync } from '@/utils/sync'

export type PageState<Data = unknown, Row = unknown> = {
  limit: Limit
  sorting?: Sorting
  data?: Data
  rows?: Row[]
  cursor?: ApiCursor
  pageCount?: number
  isLoadingMore?: boolean
  isLoadingRows?: boolean
  sortHandling?: string
  errorCode?: number
  rowErrorCode?: number
}

export type PageSelection = { limit: Limit } | { sorting: Sorting }

type Part = 'main' | 'rows'

// A combined response can own main data and rows independently. Losing both owners
// cancels its transport; losing one must not discard the other part's valid result.
const createRequestOwners = () => {
  type Operation = { controller: AbortController; parts: Set<Part> }
  const owners = new Map<Part, Operation>()

  return {
    start(parts: Part[]) {
      const operation: Operation = { controller: new AbortController(), parts: new Set(parts) }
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
        owns: (part: Part) => owners.get(part) === operation && !operation.controller.signal.aborted,
        finish() {
          for (const part of operation.parts) {
            if (owners.get(part) === operation) {
              owners.delete(part)
            }
          }
        },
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

type ListRequest = {
  point: string
  query: Record<string, string | number>
  sorting?: SortSettings
  validate: (response: ApiResponse, withRows: boolean) => void
}

export type PageVisit = ReturnType<typeof createPageVisit>
let currentVisit: PageVisit | undefined
type VisitParameters = { limit?: Limit; sorting?: Sorting & { scope: string } }
const visitParameters = new Map<string, VisitParameters>()

const saveVisitParameters = (id: string, parameters: VisitParameters) => {
  visitParameters.set(id, parameters)
  try {
    sessionStorage.setItem(`navigation.visit.${id}`, JSON.stringify(parameters))
  } catch {
    // Visit parameters remain restorable in this document even if storage fails.
  }
}

const restoreVisitParameters = (id: string) => {
  let parameters = visitParameters.get(id)
  if (parameters === undefined) {
    parameters = {}
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(`navigation.visit.${id}`) ?? 'null')
      if (typeof saved === 'object' && saved !== null) {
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
      }
    } catch {
      // Missing or invalid visit parameters use the active application setting.
    }
  }
  parameters.limit ??= activeLimit.value
  activeLimit.value = parameters.limit
  saveVisitParameters(id, parameters)
  return parameters
}

const createPageVisit = (id: string, usesApi: boolean) => {
  const parameters: VisitParameters = usesApi ? restoreVisitParameters(id) : {}
  const state = shallowReactive<PageState>({
    limit: parameters.limit ?? activeLimit.value,
    pageCount: 1,
    isLoadingMore: false,
  })
  const requests = createRequestOwners()
  // Only initial data preparation gates the visit's display. Later table operations
  // keep their own loading state and request ownership without extending this promise.
  let initialPreparation: Promise<PageState> | undefined
  let listRequest: ListRequest | undefined
  let active = true

  const selectionQuery = (query: ListRequest['query']) => {
    const sorting = listRequest?.sorting
    return {
      ...query,
      limit: state.limit,
      ...(sorting && state.sorting ? { sort: sorting.keyMap[state.sorting.key]!, dir: state.sorting.dir } : {}),
    }
  }

  const loadList = async (
    { point, query, validate }: ListRequest,
    mode: 'initial' | 'replace' | 'append' = 'initial',
    sortHandling?: string
  ) => {
    const operation = requests.start(['main', 'rows'])
    const currency = activeCurrency.value
    const append = mode === 'append'
    state.isLoadingMore = append
    state.isLoadingRows = mode === 'replace'
    state.sortHandling = sortHandling

    const accept = (response: ApiResponse, withRows: boolean) => {
      let accepted = false
      if (operation.owns('main')) {
        state.data = response.data
        state.errorCode = undefined
        accepted = true
      }
      if (withRows && operation.owns('rows')) {
        if (append) {
          if (response.rows?.length) {
            state.rows = [...(state.rows ?? []), ...response.rows]
            state.pageCount = (state.pageCount ?? 1) + 1
          }
        } else {
          state.rows = response.rows
          state.pageCount = 1
        }
        state.cursor = response.cursor
        state.rowErrorCode = undefined
        accepted = true
      }
      if (accepted) {
        acceptHttpTip(response.tip, currency)
        recordSync()
      }
    }

    try {
      const response = await requestApi(point, query, currency, operation.signal)
      validate(response, true)
      accept(response, true)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 500
      if (append || mode === 'replace') {
        // The existing list remains usable. Cancellation has already revoked
        // ownership and must not turn into a table error or a fallback.
        if (operation.owns('rows')) {
          if (mode === 'replace') {
            state.rows = undefined
            state.cursor = undefined
            state.pageCount = 1
          }
          state.rowErrorCode = code
        }
      } else {
        operation.signal.throwIfAborted()
        if (code === 404) {
          if (operation.owns('main')) {
            state.errorCode = code
          }
        } else {
          if (operation.owns('rows')) {
            state.rows = undefined
            state.cursor = undefined
            state.rowErrorCode = code
          }
          if (operation.owns('main')) {
            // A foreground visit needs main data. Omit every row parameter and give
            // this single fallback its own HTTP deadline, within the same ownership.
            try {
              const fallbackCurrency = activeCurrency.value
              const response = await requestApi(point, {}, fallbackCurrency, operation.signal)
              validate(response, false)
              // The fallback may start after an independent currency change.
              if (operation.owns('main')) {
                state.data = response.data
                state.errorCode = undefined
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
        state.isLoadingMore = false
        state.isLoadingRows = false
        state.sortHandling = undefined
      }
      operation.finish()
    }
    return state
  }

  return {
    id,
    state,
    prepareList(request: ListRequest) {
      if (!active) {
        return Promise.reject(new DOMException('Visit superseded', 'AbortError'))
      }
      if (initialPreparation === undefined) {
        listRequest = request
        if (request.sorting) {
          const { scope, keyMap } = request.sorting
          const saved = parameters.sorting
          const sorting =
            saved?.scope === scope && Object.hasOwn(keyMap, saved.key)
              ? { key: saved.key, dir: saved.dir }
              : getActiveSorting(request.sorting)
          state.sorting = sorting
          restoreSorting(scope, sorting)
          parameters.sorting = { scope, ...sorting }
          saveVisitParameters(id, parameters)
        }
        listRequest = { ...request, query: selectionQuery(request.query) }
        initialPreparation = loadList(listRequest)
      }
      return initialPreparation
    },
    selectSort(key: string) {
      if (active && listRequest?.sorting && state.sorting && Object.hasOwn(listRequest.sorting.keyMap, key)) {
        const sorting: Sorting = {
          key,
          dir: key === state.sorting.key ? (state.sorting.dir === 'asc' ? 'desc' : 'asc') : state.sorting.dir,
        }
        // Save the explicit choice before a possible page reset creates a new visit.
        selectSorting(listRequest.sorting.scope, sorting)
        return sorting
      }
    },
    async changeSelection(selection: PageSelection) {
      if (active && listRequest) {
        if ('limit' in selection) {
          state.limit = selection.limit
          parameters.limit = selection.limit
        } else if (listRequest.sorting) {
          state.sorting = selection.sorting
          parameters.sorting = { scope: listRequest.sorting.scope, ...selection.sorting }
        }
        saveVisitParameters(id, parameters)
        listRequest = { ...listRequest, query: selectionQuery({ ...listRequest.query, page: 1 }) }
        // Every sort activation replaces the list, including columns sharing an API key.
        await loadList(listRequest, 'replace', 'sorting' in selection ? selection.sorting.key : undefined)
      }
    },
    async loadMore() {
      if (
        active &&
        state.data &&
        state.rows &&
        state.cursor?.next &&
        !state.errorCode &&
        !state.isLoadingMore &&
        !state.isLoadingRows &&
        listRequest
      ) {
        const query: Record<string, string | number> = { ...listRequest.query, after: state.cursor.after }
        // Continuation belongs to the displayed rows, independently of the URL's page number.
        delete query.page
        await loadList({ ...listRequest, query }, 'append')
      }
    },
    notFound() {
      state.errorCode = 404
      return Promise.resolve(state)
    },
    cancel() {
      active = false
      requests.cancel()
    },
  }
}

export const preparePageVisit = (id: string, refresh: boolean, usesApi: boolean) => {
  if (currentVisit?.id !== id || refresh) {
    currentVisit?.cancel()
    currentVisit = createPageVisit(id, usesApi)
  }
  return currentVisit
}

export const loadMoreRows = async (state: PageState) => {
  // A retained view must never append to the newer visit, even at the same URL.
  if (currentVisit?.state === state) {
    await currentVisit.loadMore()
  }
}

export const selectPageSort = (state: PageState, key: string) => {
  if (currentVisit?.state === state) {
    return currentVisit.selectSort(key)
  }
}

export const changePageSelection = async (state: PageState, selection: PageSelection) => {
  if (currentVisit?.state === state) {
    await currentVisit.changeSelection(selection)
  }
}

export const stopPageRequests = () => {
  currentVisit?.cancel()
  currentVisit = undefined
}
