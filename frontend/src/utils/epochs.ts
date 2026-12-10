import type { RouteLocationNormalizedLoaded } from 'vue-router'

import BashoImage from '@/assets/images/basho.webp'
import ByronImage from '@/assets/images/byron.webp'
import GoguenImage from '@/assets/images/goguen.webp'
import ShelleyImage from '@/assets/images/shelley.webp'
import VoltaireImage from '@/assets/images/voltaire.webp'

import { blockSortKeyMap } from '@/utils/blocks'
import { type PageVisit, numberedPage } from '@/utils/page'
import { transactionSortKeyMap } from '@/utils/transactions'

export const epochTabs = { scope: 'epoch', ids: ['blocks', 'transactions'] } as const

export type EpochData = { epoch_no: number; epoch_slot_no: number | null; slot_no: number }
export const epochAmountFields = [
  'tx_amount',
  'circulating_supply',
  'pool_fee',
  'reward_amount',
  'stake',
  'tx_out_sum',
  'tx_fee',
] as const
export const epochCountFields = [
  'pool_with_block',
  'pool_with_stake',
  'delegator_with_stake',
  'account_with_reward',
  'account_with_amount',
  'byron_with_amount',
  'pool_register',
  'pool_retire',
  'block_with_tx',
  'token',
  'token_policy',
  'token_holder',
  'token_tx',
  'tx',
  'block',
  'block_size',
] as const
export type EpochInteger = number | `${number}` | null
export type EpochRow = {
  no: number
  exchange_rate: number
  params: { max_block_size: number | null; max_tx_size: number | null }
} & Record<(typeof epochAmountFields)[number], `${number}` | null> &
  Record<(typeof epochCountFields)[number], EpochInteger>

export type EpochItemData = EpochRow & {
  current_epoch_no: number
  current_epoch_slot_no: number | null
  nonce: string | null
}

export const epochSortKeyMap = {
  no: 'no',
  tx_amount: 'tx_amount',
  circulating_supply: 'circulating_supply',
  pool_with_block: 'pool_with_block',
  pool_with_stake: 'pool_with_stake',
  pool_fee: 'pool_fee',
  reward_amount: 'reward_amount',
  delegator_with_stake: 'delegator_with_stake',
  account_with_reward: 'account_with_reward',
  stake: 'stake',
  holder: 'holder',
  pool_register: 'pool_register',
  pool_retire: 'pool_retire',
  block_with_tx: 'block_with_tx',
  token: 'token',
  token_policy: 'token_policy',
  token_holder: 'token_holder',
  token_tx: 'token_tx',
  tx_out_sum: 'tx_out_sum',
  tx_fee: 'tx_fee',
  tx: 'tx',
  block: 'block',
  block_size: 'block_size',
  start: 'no',
  end: 'no',
  market_cap: 'market_cap',
  exchange_rate: 'exchange_rate',
}

export const prepareEpochs = (visit: PageVisit, route: RouteLocationNormalizedLoaded) => {
  const page = numberedPage(route.query.page)
  return page === undefined
    ? visit.notFound()
    : visit.prepareList({
        point: 'epochs',
        query: { rows: 'epochs', page },
        currency: { main: false, rows: true },
        sorting: { scope: 'epochs', keyMap: epochSortKeyMap },
      })
}

export const prepareEpoch = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({
    point: `epochs/${route.params.id}`,
    currency: true,
    tabs: {
      blocks: { currency: false, sorting: { scope: 'epochs.blocks', keyMap: blockSortKeyMap } },
      transactions: { currency: false, sorting: { scope: 'epochs.transactions', keyMap: transactionSortKeyMap } },
    },
  })

const epochImages = {
  byron: ByronImage,
  shelley: ShelleyImage,
  goguen: GoguenImage,
  basho: BashoImage,
  voltaire: VoltaireImage,
}
export const getEpochName = (epoch: number) => {
  if (epoch >= import.meta.env.VITE_VOLTAIRE_EPOCH) {
    return 'voltaire'
  }
  if (epoch >= import.meta.env.VITE_BASHO_EPOCH) {
    return 'basho'
  }
  if (epoch >= import.meta.env.VITE_GOGUEN_EPOCH) {
    return 'goguen'
  }
  if (epoch >= import.meta.env.VITE_SHELLEY_EPOCH) {
    return 'shelley'
  }
  return 'byron'
}
export const getEpochImage = (epoch: number) => epochImages[getEpochName(epoch)]
export const getEpochStartTime = (epoch: number) =>
  import.meta.env.VITE_NETWORK_START_TIME + epoch * import.meta.env.VITE_EPOCH_LENGTH * import.meta.env.VITE_SLOT_LENGTH
export const getEpochEndTime = (epoch: number) => getEpochStartTime(epoch + 1) - import.meta.env.VITE_SLOT_LENGTH
