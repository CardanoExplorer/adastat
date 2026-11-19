import { shallowReactive } from 'vue'

import { activeCurrency } from '@/i18n/currency'
import { ApiError, requestApi } from '@/utils/api'
import type { ApiCursor, ApiResponse } from '@/utils/api'
import { acceptHttpTip } from '@/utils/socket'
import { recordSync } from '@/utils/sync'

export type PageState<Data = unknown, Row = unknown> = {
  data?: Data
  rows?: Row[]
  cursor?: ApiCursor
  pageCount?: number
  isLoadingMore?: boolean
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

function createPageVisit(id: string) {
  const state = shallowReactive<PageState>({ pageCount: 1, isLoadingMore: false })
  const requests = createRequestOwners()
  let preparation: Promise<PageState> | undefined
  let listRequest: ListRequest | undefined
  let active = true

  async function loadList({ point, query, validate }: ListRequest, append = false) {
    const operation = requests.start(['main', 'rows'])
    const currency = activeCurrency.value
    if (append) {
      state.isLoadingMore = true
    }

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
      if (append) {
        // The existing list remains usable. Cancellation has already revoked
        // ownership and must not turn into an append error or a fallback.
        if (operation.owns('rows')) {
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
      if (append && operation.owns('rows')) {
        state.isLoadingMore = false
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
      if (preparation === undefined) {
        listRequest = request
        preparation = loadList(request)
      }
      return preparation
    },
    async loadMore() {
      if (
        active &&
        state.data &&
        state.rows &&
        state.cursor?.next &&
        !state.errorCode &&
        !state.isLoadingMore &&
        listRequest
      ) {
        const query: Record<string, string | number> = { ...listRequest.query, after: state.cursor.after }
        // Continuation belongs to the displayed rows, independently of the URL's page number.
        delete query.page
        await loadList({ ...listRequest, query }, true)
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

export function preparePageVisit(id: string, refresh: boolean) {
  if (currentVisit?.id !== id || refresh) {
    currentVisit?.cancel()
    currentVisit = createPageVisit(id)
  }
  return currentVisit
}

export async function loadMoreRows(state: PageState) {
  // A retained view must never append to the newer visit, even at the same URL.
  if (currentVisit?.state === state) {
    await currentVisit.loadMore()
  }
}

export function stopPageRequests() {
  currentVisit?.cancel()
  currentVisit = undefined
}
