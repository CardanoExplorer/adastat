import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { type PageVisit, numberedPage } from '@/utils/page'
import type { Sorting } from '@/utils/settings'
import type { TransactionRow } from '@/utils/transactions'

export type BlockData = {
  block_height: number
  block_with_tx: number
  avg_block: number
  sum_block_size: number
  versions: Record<string, { 1: number; 24: number }>
  density: number[]
}

export type BlockRow = {
  hash: string
  no: number | null
  epoch_no: number | null
  slot_no: number | null
  epoch_slot_no: number | null
  time: number
  size: number
  utilization: number | null
  tx: number
  tx_amount: string | null
  tx_out_sum: string | null
  tx_fee: string | null
  proto_major: number
  proto_minor: number
  pool_hash: string | null
  pool_name: string | null
  pool_ticker: string | null
  pool_bech32: string | null
}

export type BlockTransactionRow = Pick<
  TransactionRow,
  'hash' | 'block_index' | 'amount' | 'out_sum' | 'fee' | 'deposit' | 'token' | 'size' | 'utilization' | 'script_size'
>

export type BlockItemData = BlockRow & {
  confirmation: number
  previous?: Pick<BlockRow, 'hash' | 'no'> | null
  next?: Pick<BlockRow, 'hash' | 'no'> | null
  transactions: { rows: BlockTransactionRow[] }
}

export const blockTabs = { scope: 'block', ids: ['transactions'] } as const

export const blockAssuranceLevel = (confirmations: number) =>
  confirmations >= 9 ? 'high' : confirmations >= 3 ? 'medium' : 'low'

const stopBlockRefresh = (data: unknown) => {
  const { confirmation, tx, transactions } = data as BlockItemData
  return (
    blockAssuranceLevel(confirmation) === 'high' &&
    transactions.rows.length === tx &&
    transactions.rows.every(({ amount, token }) => amount != null && token != null)
  )
}

export const blockTransactionSortKeyMap = {
  transaction: 'block_index',
  block_index: 'block_index',
  amount: 'amount',
  out_sum: 'out_sum',
  fee: 'fee',
  deposit: 'deposit',
  token: 'token',
  size: 'size',
  script_size: 'script_size',
} as const

const sortBlockTransactions = (rows: readonly unknown[], sorting: Sorting) => {
  const field = blockTransactionSortKeyMap[sorting.key as keyof typeof blockTransactionSortKeyMap]
  const direction = sorting.dir === 'asc' ? 1 : -1
  return [...(rows as readonly BlockTransactionRow[])].sort((left, right) => {
    const a = BigInt(left[field] ?? 0),
      b = BigInt(right[field] ?? 0)
    return a < b ? -direction : a > b ? direction : 0
  })
}

export const blockSortKeyMap = {
  block: 'no',
  time: 'no',
  tx: 'tx',
  size: 'size',
  slot_no: 'no',
  epoch_slot: 'no',
  tx_amount: 'tx_amount',
  tx_out_sum: 'tx_out_sum',
  tx_fee: 'tx_fee',
}

export const prepareBlocks = (visit: PageVisit, route: RouteLocationNormalizedLoaded) => {
  const page = numberedPage(route.query.page)
  return page === undefined
    ? visit.notFound()
    : visit.prepareList({
        point: 'blocks',
        currency: { main: false, rows: false },
        query: { rows: 'blocks', page },
        sorting: { scope: 'blocks', keyMap: blockSortKeyMap },
      })
}

export const prepareBlock = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({
    point: `blocks/${route.params.id}`,
    currency: false,
    stopRefreshingWhen: stopBlockRefresh,
    localRows: {
      transactions: {
        identity: (data) => (data as BlockItemData).hash,
        rows: (data) => (data as BlockItemData).transactions.rows,
        compareFields: ['hash', 'amount', 'token'] satisfies (keyof BlockTransactionRow)[],
        sorting: { scope: 'blocks.transactions', keyMap: blockTransactionSortKeyMap, sortRows: sortBlockTransactions },
      },
    },
  })
