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
  const state = shallowReactive<PageState>({})
  const requests = createRequestOwners()
  let preparation: Promise<PageState> | undefined
  let active = true

  async function loadList({ point, query, validate }: ListRequest) {
    const operation = requests.start(['main', 'rows'])
    const currency = activeCurrency.value

    function accept(response: ApiResponse, withRows: boolean) {
      let accepted = false
      if (operation.owns('main')) {
        state.data = response.data
        state.errorCode = undefined
        accepted = true
      }
      if (withRows && operation.owns('rows')) {
        state.rows = response.rows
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
      operation.signal.throwIfAborted()
      const code = error instanceof ApiError ? error.code : 500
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
    } finally {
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
      preparation ??= loadList(request)
      return preparation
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

export function stopPageRequests() {
  currentVisit?.cancel()
  currentVisit = undefined
}
