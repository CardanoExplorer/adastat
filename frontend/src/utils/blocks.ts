import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { type PageVisit, numberedPage } from '@/utils/page'

export type BlockData = {
  block_height: number
  block_with_tx: number
  avg_block: number
  sum_block_size: number
}

export type BlockRow = {
  hash: string
  no: number | null
  epoch_no: number | null
  slot_no: number | null
  epoch_slot_no: number | null
  time: number
  size: number
  tx: number
  tx_amount: string | null
  tx_out_sum: string | null
  tx_fee: string | null
  proto_major: number
  proto_minor: number
  pool_name: string | null
  pool_ticker: string | null
  pool_bech32: string | null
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
