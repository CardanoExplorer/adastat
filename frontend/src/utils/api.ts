import type { Currency } from '@/i18n/currency'

export type ApiCursor = { after: string | number; next: boolean }
export type ApiResponse<Data = unknown, Row = unknown> = {
  code: 200
  data: Data
  rows?: Row[]
  cursor?: ApiCursor
  tip?: unknown
}

export class ApiError extends Error {
  constructor(readonly code: number) {
    super(`API request failed (${code})`)
  }
}

export const requestApi = async (
  point: string,
  query: Record<string, string | number>,
  currency: Currency,
  signal: AbortSignal
): Promise<ApiResponse> => {
  signal.throwIfAborted()
  const controller = new AbortController()
  const cancel = () => controller.abort(signal.reason)
  signal.addEventListener('abort', cancel, { once: true })
  let timedOut = false
  // The deadline includes reading the complete body, not just receiving headers.
  const timer = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, 30_000)

  try {
    const params = new URLSearchParams({ currency })
    for (const [key, value] of Object.entries(query)) {
      params.set(key, String(value))
    }
    const response = await fetch(`${import.meta.env.VITE_API_PATH}/${point}.json?${params}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-cache',
      signal: controller.signal,
    })
    controller.signal.throwIfAborted()
    if (!response.ok) {
      // The HTTP status already confirms the failure, including 404. Do not let
      // a stalled error body turn that result into a timeout and a fallback.
      controller.abort()
      throw new ApiError(response.status)
    }
    const body = await response.text()
    controller.signal.throwIfAborted()
    let result: unknown
    try {
      result = JSON.parse(body)
    } catch {
      throw new ApiError(500)
    }
    if (typeof result !== 'object' || result === null || !('code' in result)) {
      throw new ApiError(500)
    }
    if (result.code !== 200) {
      throw new ApiError(typeof result.code === 'number' ? result.code : 500)
    }
    if (!('data' in result) || typeof result.data !== 'object' || result.data === null || Array.isArray(result.data)) {
      throw new ApiError(500)
    }
    return result as ApiResponse
  } catch (error) {
    signal.throwIfAborted()
    throw timedOut ? new ApiError(504) : error instanceof ApiError ? error : new ApiError(503)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}
