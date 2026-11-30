import { computed, readonly, ref, shallowRef, watch } from 'vue'

import { type Currency, activeCurrency } from '@/i18n/currency'
import { isActive } from '@/utils/activity'
import { isModalOpen } from '@/utils/modals'
import { lastSyncTime, recordSync } from '@/utils/sync'

export type SocketData = {
  epoch_no: number
  slot_no: number
  epoch_slot_no: number
  block_no: number
  block_hash: string
  exchange_rate?: number
  circulating_supply?: `${number}`
  coin_rank?: number
  coin_volume?: number
}

type NewBlockListener = (data: SocketData, initialTip: boolean) => void

const currentTip = shallowRef<{ currency: Currency; data: SocketData }>()
const httpTip = shallowRef<{ currency: Currency; data: SocketData }>()
const displayedTip = shallowRef<{ currency: Currency; data: SocketData }>()
const connectionState = ref<'inactive' | 'connecting' | 'open' | 'retrying'>('inactive')
const newBlockListeners = new Set<NewBlockListener>()
const initialTipTimeout = 5000
const reconnectInterval = 5000

let greatestHeight: number | undefined
let preparingCurrency = false
let stopLifecycle: (() => void) | undefined

export const socketTip = readonly(currentTip)
const acceptedTip = computed(() => {
  const tip = currentTip.value?.currency === activeCurrency.value ? currentTip.value : httpTip.value
  return tip?.currency === activeCurrency.value ? tip.data : undefined
})
export const indicatorTip = computed(() =>
  displayedTip.value?.currency === activeCurrency.value ? displayedTip.value.data : undefined
)

const displayTip = (currency: Currency, data: SocketData, foreground = false) => {
  // Only foreground preparation and an explicit currency change bypass the modal
  // freeze. Missing values alone do not make a later background tip foreground work.
  if (foreground || !isModalOpen.value || preparingCurrency) {
    displayedTip.value = { currency, data }
    preparingCurrency = false
  }
}

export const displayPreparedTip = () => {
  const data = acceptedTip.value
  if (data) {
    // The prepared destination uses current source priority, even when its source
    // modal remains displayed underneath the navigation overlay until this reveal.
    displayTip(activeCurrency.value, data, true)
  }
}

const parseTip = (value: unknown): SocketData | undefined => {
  if (typeof value === 'object' && value !== null) {
    const data = value as Record<string, unknown>
    const isInteger = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    const optionalNumber = (value: unknown) =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined

    if (
      isInteger(data.epoch_no) &&
      isInteger(data.slot_no) &&
      isInteger(data.epoch_slot_no) &&
      isInteger(data.block_no) &&
      typeof data.block_hash === 'string'
    ) {
      return {
        epoch_no: data.epoch_no as number,
        slot_no: data.slot_no as number,
        epoch_slot_no: data.epoch_slot_no as number,
        block_no: data.block_no as number,
        block_hash: data.block_hash,
        exchange_rate: optionalNumber(data.exchange_rate),
        circulating_supply:
          typeof data.circulating_supply === 'string' && /^\d+$/.test(data.circulating_supply)
            ? (data.circulating_supply as `${number}`)
            : undefined,
        coin_rank: optionalNumber(data.coin_rank),
        coin_volume: optionalNumber(data.coin_volume),
      }
    }
  }
}

export const acceptHttpTip = (value: unknown, currency: Currency) => {
  if (currency === activeCurrency.value && currentTip.value?.currency !== currency) {
    const data = parseTip(value)
    if (data) {
      httpTip.value = { currency, data }
      displayTip(currency, data)
    }
  }
}

export const onNewBlock = (listener: NewBlockListener) => {
  newBlockListeners.add(listener)
  return () => newBlockListeners.delete(listener)
}

export const initializeSocket = () => {
  if (stopLifecycle) {
    return stopLifecycle
  }

  let socket: WebSocket | undefined
  let firstTipTimer: number | undefined
  let reconnectTimer: number | undefined
  let stopped = false

  const disconnect = () => {
    clearTimeout(firstTipTimer)
    firstTipTimer = undefined
    if (socket) {
      const previous = socket
      socket = undefined
      previous.onopen = null
      previous.onmessage = null
      previous.onerror = null
      previous.onclose = null
      if (previous.readyState < WebSocket.CLOSING) {
        previous.close()
      }
    }
  }

  const reconnect = () => {
    disconnect()
    connectionState.value = 'retrying'
    clearTimeout(reconnectTimer)
    reconnectTimer = window.setTimeout(connect, reconnectInterval)
  }

  const connect = () => {
    clearTimeout(reconnectTimer)
    reconnectTimer = undefined
    if (!stopped && isActive.value && !socket) {
      connectionState.value = 'connecting'
      const currency = activeCurrency.value
      let client: WebSocket
      try {
        const url = new URL(import.meta.env.VITE_SOCKET_PATH, window.location.origin)
        url.protocol = url.protocol.replace('http', 'ws')
        url.searchParams.set('currency', currency)
        client = new WebSocket(url)
      } catch {
        reconnect()
        return
      }

      socket = client
      const isCurrent = () => isActive.value && socket === client && currency === activeCurrency.value
      const failed = () => {
        if (isCurrent()) {
          reconnect()
        }
      }

      // Opening the connection does not extend the deadline for its first valid tip.
      firstTipTimer = window.setTimeout(failed, initialTipTimeout)
      client.onopen = () => {
        if (isCurrent()) {
          connectionState.value = 'open'
        }
      }
      client.onerror = failed
      client.onclose = failed
      client.onmessage = (event) => {
        if (isCurrent()) {
          let value: unknown
          try {
            value = JSON.parse(event.data)
          } catch {
            return
          }
          const data = parseTip(value)
          if (data) {
            const initialTip = firstTipTimer !== undefined
            clearTimeout(firstTipTimer)
            firstTipTimer = undefined
            currentTip.value = { currency, data }
            displayTip(currency, data)

            const isNewBlock = greatestHeight !== undefined && data.block_no > greatestHeight
            if (greatestHeight === undefined || isNewBlock) {
              greatestHeight = data.block_no
            }
            if (lastSyncTime.value === undefined || isNewBlock) {
              recordSync()
            }
            if (isNewBlock) {
              for (const listener of newBlockListeners) {
                listener(data, initialTip)
              }
            }
          }
        }
      }
    }
  }

  const stopActivity = watch(
    isActive,
    (active) => {
      if (active) {
        connect()
      } else {
        clearTimeout(reconnectTimer)
        disconnect()
        connectionState.value = 'inactive'
      }
    },
    { flush: 'sync' }
  )

  const stopCurrency = watch(
    activeCurrency,
    () => {
      currentTip.value = undefined
      httpTip.value = undefined
      displayedTip.value = undefined
      preparingCurrency = true
      clearTimeout(reconnectTimer)
      disconnect()
      connect()
    },
    { flush: 'sync' }
  )

  connect()

  const stop = () => {
    if (stopped) {
      return
    }
    stopped = true
    preparingCurrency = false
    stopActivity()
    stopCurrency()
    clearTimeout(reconnectTimer)
    disconnect()
    connectionState.value = 'inactive'
    stopLifecycle = undefined
  }
  stopLifecycle = stop
  return stop
}

export const prepareSocketTip = (signal: AbortSignal): Promise<void> => {
  const finished = () =>
    acceptedTip.value !== undefined || connectionState.value === 'retrying' || connectionState.value === 'inactive'

  if (finished() || signal.aborted) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      stop()
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = window.setTimeout(finish, initialTipTimeout)
    const stop = watch(
      [acceptedTip, connectionState],
      () => {
        if (finished()) {
          finish()
        }
      },
      { flush: 'sync' }
    )
    signal.addEventListener('abort', finish, { once: true })
  })
}
