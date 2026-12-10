import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { type PageVisit, numberedPage } from '@/utils/page'

export type TransactionData = {
  tx: number
  live_load: number
  avg_tx: number
  tx_fee: string
}

export type TransactionRow = {
  hash: string
  block_no: number
  block_index: number
  block_hash: string
  epoch_no: number | null
  slot_no: number | null
  epoch_slot_no: number | null
  time: number
  size: number
  utilization: number | null
  amount: string | null
  out_sum: string
  fee: string
  deposit: string | null
  script_size: number
  token: number | null
}

export const transactionSortKeyMap = {
  transaction: 'time',
  time: 'time',
  amount: 'amount',
  out_sum: 'out_sum',
  fee: 'fee',
  deposit: 'deposit',
  token: 'token',
  size: 'size',
  script_size: 'script_size',
  block_index: 'time',
  slot_no: 'time',
  epoch_slot: 'time',
}

export const prepareTransactions = (visit: PageVisit, route: RouteLocationNormalizedLoaded) => {
  const page = numberedPage(route.query.page)
  return page === undefined
    ? visit.notFound()
    : visit.prepareList({
        point: 'transactions',
        currency: { main: false, rows: false },
        query: { rows: 'transactions', page },
        sorting: { scope: 'transactions', keyMap: transactionSortKeyMap },
      })
}
