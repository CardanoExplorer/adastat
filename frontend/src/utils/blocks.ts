import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { ApiError } from '@/utils/api'
import type { ApiResponse } from '@/utils/api'
import type { PageVisit } from '@/utils/page'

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

export const numberedPage = (value: RouteLocationNormalizedLoaded['query']['page'] | undefined) => {
  if (value === undefined) {
    return 1
  }
  if (typeof value === 'string' && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value))) {
    return Number(value)
  }
}

const validateBlocks = (response: ApiResponse, withRows: boolean) => {
  const data = response.data as Record<string, unknown>
  const isNumber = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  if (!['block_height', 'block_with_tx', 'avg_block', 'sum_block_size'].every((key) => isNumber(data[key]))) {
    throw new ApiError(500)
  }
  if (withRows) {
    if (
      !Array.isArray(response.rows) ||
      !response.rows.every((value) => {
        if (typeof value !== 'object' || value === null) {
          return false
        }
        const row = value as Record<string, unknown>
        return (
          typeof row.hash === 'string' &&
          ['time', 'size', 'tx', 'proto_major', 'proto_minor'].every((key) => isNumber(row[key])) &&
          ['no', 'epoch_no', 'slot_no', 'epoch_slot_no'].every((key) => row[key] === null || isNumber(row[key])) &&
          ['tx_amount', 'tx_out_sum', 'tx_fee'].every(
            (key) => row[key] === null || (typeof row[key] === 'string' && /^\d+$/.test(row[key]))
          ) &&
          ['pool_name', 'pool_ticker', 'pool_bech32'].every((key) => row[key] === null || typeof row[key] === 'string')
        )
      }) ||
      (response.cursor !== undefined &&
        (typeof response.cursor !== 'object' ||
          response.cursor === null ||
          typeof response.cursor.after !== 'string' ||
          response.cursor.after.length === 0 ||
          typeof response.cursor.next !== 'boolean'))
    ) {
      throw new ApiError(500)
    }
  }
}

export const prepareBlocks = (visit: PageVisit, route: RouteLocationNormalizedLoaded) => {
  const page = numberedPage(route.query.page)
  return page === undefined
    ? visit.notFound()
    : visit.prepareList({
        point: 'blocks',
        query: { rows: 'blocks', page },
        sorting: { scope: 'blocks', keyMap: blockSortKeyMap },
        validate: validateBlocks,
      })
}
