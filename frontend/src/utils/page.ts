import { shallowReactive } from 'vue'

import { activeCurrency } from '@/i18n/currency'
import { ApiError, requestApi } from '@/utils/api'
import type { ApiCursor, ApiResponse } from '@/utils/api'
import { activeLimit, limitList } from '@/utils/settings'
import type { Limit } from '@/utils/settings'
import { acceptHttpTip } from '@/utils/socket'
import { recordSync } from '@/utils/sync'

export type PageState<Data = unknown, Row = unknown> = {
  limit: Limit
  data?: Data
  rows?: Row[]
  cursor?: ApiCursor
  pageCount?: number
  isLoadingMore?: boolean
  isLoadingRows?: boolean
  errorCode?: number
  rowErrorCode?: number
}

type Part = 'main' | 'rows'

// A combined response can own main data and rows independently. Losing both owners
// cancels its transport; losing one must not discard the other part's valid result.
function createRequestOwners() {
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
  validate: (response: ApiResponse, withRows: boolean) => void
}

export type PageVisit = ReturnType<typeof createPageVisit>
let currentVisit: PageVisit | undefined
const visitLimits = new Map<string, Limit>()

function saveVisitLimit(id: string, limit: Limit) {
  visitLimits.set(id, limit)
  try {
    sessionStorage.setItem(`navigation.visit.${id}`, JSON.stringify({ limit }))
  } catch {
    // Visit parameters remain restorable in this document even if storage fails.
  }
}

function restoreVisitLimit(id: string) {
  let limit = visitLimits.get(id)
  if (limit === undefined) {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(`navigation.visit.${id}`) ?? 'null')
      if (typeof saved === 'object' && saved !== null && 'limit' in saved) {
        limit = limitList.find((limit) => limit === saved.limit)
      }
    } catch {
      // Missing or invalid visit parameters use the active application setting.
    }
    limit ??= activeLimit.value
    saveVisitLimit(id, limit)
  }
  activeLimit.value = limit
  return limit
}

function createPageVisit(id: string, usesApi: boolean) {
  const state = shallowReactive<PageState>({
    limit: usesApi ? restoreVisitLimit(id) : activeLimit.value,
    pageCount: 1,
    isLoadingMore: false,
  })
  const requests = createRequestOwners()
  // Only initial data preparation gates the visit's display. Later table operations
  // keep their own loading state and request ownership without extending this promise.
  let initialPreparation: Promise<PageState> | undefined
  let listRequest: ListRequest | undefined
  let active = true

  async function loadList({ point, query, validate }: ListRequest, mode: 'initial' | 'replace' | 'append' = 'initial') {
    const operation = requests.start(['main', 'rows'])
    const currency = activeCurrency.value
    const append = mode === 'append'
    state.isLoadingMore = append
    state.isLoadingRows = mode === 'replace'

    function accept(response: ApiResponse, withRows: boolean) {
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
        initialPreparation = loadList(request)
      }
      return initialPreparation
    },
    async changeLimit(limit: Limit) {
      if (active && listRequest) {
        state.limit = limit
        saveVisitLimit(id, limit)
        listRequest = { ...listRequest, query: { ...listRequest.query, limit, page: 1 } }
        await loadList(listRequest, 'replace')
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

export function preparePageVisit(id: string, refresh: boolean, usesApi: boolean) {
  if (currentVisit?.id !== id || refresh) {
    currentVisit?.cancel()
    currentVisit = createPageVisit(id, usesApi)
  }
  return currentVisit
}

export async function loadMoreRows(state: PageState) {
  // A retained view must never append to the newer visit, even at the same URL.
  if (currentVisit?.state === state) {
    await currentVisit.loadMore()
  }
}

export async function changePageLimit(state: PageState, limit: Limit) {
  if (currentVisit?.state === state) {
    await currentVisit.changeLimit(limit)
  }
}

export function stopPageRequests() {
  currentVisit?.cancel()
  currentVisit = undefined
}
