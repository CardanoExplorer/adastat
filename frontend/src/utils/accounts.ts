import { type Ref, ref, shallowReactive } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

import type { ApiCursor } from '@/utils/api'
import { type PageState, type PageVisit, updatePageRow } from '@/utils/page'

export const accountTabs = { scope: 'account', ids: ['activity', 'nfts', 'fts', 'staking'] } as const

export type AccountData = {
  bech32: string
  base16: string
  adahandle: string | null
  balance: string
  reward_balance: string
  tx: number
}

export type AccountActivityToken = {
  policy: string
  asset_name_hex: string
  asset_name: string
  fingerprint: string
  name: string | null
  decimals: number | null
  quantity: string
  mint_quantity?: string
}

export type AccountActivityRow = {
  tx_hash?: string
  tx_fee?: string
  tx_deposit?: string | null
  epoch_no: number
  time: number
  amount: string
  token: number
  tokens: { rows: AccountActivityToken[] }
  certs?: ('reg' | 'dereg' | 'pool' | 'drep' | 'withdrawal' | 'mint' | 'burn')[]
  desc?: string
}

export type AccountNft = {
  asset_name_hex: string
  asset_name: string
  fingerprint: string
  name: string | null
  image: string
}
export type AccountNftCollection = {
  policy: string
  token_count: string | number
  total_token_count: string | number
  tokens: { rows: AccountNft[]; cursor?: ApiCursor }
}

export type AccountTokenRow = {
  policy: string
  asset_name_hex: string
  asset_name: string
  fingerprint: string
  name: string | null
  ticker: string | null
  image: string
  genuine: boolean | null
  quantity: string
  decimals: number
}

export type AccountStakingRow = {
  earned_epoch_no: number
  stake: string | null
  amount: string | null
  type?: 'member' | 'leader' | 'orphan' | 'none' | 'zero' | null
  time: number | null
  pool_hash: string | null
  pool_bech32: string | null
  pool_name: string | null
  pool_ticker: string | null
}

export const accountStakingSortKeyMap = { epoch: 'epoch', stake: 'stake', amount: 'rewards' }

export const prepareAccount = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({
    point: `accounts/${route.params.id}`,
    currency: false,
    tabs: {
      activity: { currency: false },
      nfts: { currency: false },
      fts: { currency: false },
      staking: { currency: false, sorting: { scope: 'accounts.staking', keyMap: accountStakingSortKeyMap } },
    },
  })

export const getAccountActivityType = (row: AccountActivityRow) => {
  if (!row.tx_hash) {
    return 'reward'
  }
  const amount = BigInt(row.amount)
  const paysTxCosts = amount === -BigInt(row.tx_fee ?? 0) - BigInt(row.tx_deposit ?? 0)
  const adaNeutral = amount === 0n || paysTxCosts
  let positive = !adaNeutral && amount > 0n,
    negative = !adaNeutral && amount < 0n

  for (const token of row.tokens.rows) {
    const quantity = BigInt(token.quantity) - (paysTxCosts ? BigInt(token.mint_quantity ?? 0) : 0n)
    positive ||= quantity > 0n
    negative ||= quantity < 0n
    if (positive && negative) {
      return 'swap'
    }
  }
  return positive ? 'in' : negative ? 'out' : 'intra'
}

// Expansion belongs to the displayed record: cached history retains it, while
// new portions start collapsed and evicted records can be garbage-collected.
const tokenExpansion = new WeakMap<AccountActivityRow, Ref<boolean>>()
export const getAccountTokenExpansion = (row: AccountActivityRow) => {
  let expanded = tokenExpansion.get(row)
  if (expanded === undefined) {
    expanded = ref(false)
    tokenExpansion.set(row, expanded)
  }
  return expanded
}

type NftCollectionView = { loading: boolean; errorCode?: number; scrollLeft: number }
const collectionViews = new WeakMap<AccountNftCollection, NftCollectionView>()
export const getNftCollectionView = (row: AccountNftCollection) => {
  let view = collectionViews.get(row)
  if (view === undefined) {
    view = shallowReactive<NftCollectionView>({ loading: false, scrollLeft: 0 })
    collectionViews.set(row, view)
  }
  return view
}

export const loadMoreAccountNfts = async (
  state: PageState<AccountData, AccountNftCollection>,
  row: AccountNftCollection
) => {
  const view = getNftCollectionView(row)
  if (!view.loading && row.tokens.cursor?.next) {
    view.loading = true
    view.errorCode = undefined
    try {
      await updatePageRow(state, {
        row,
        key: row.policy,
        query: { policy: row.policy, after: row.tokens.cursor.after },
        apply: (rows) => {
          const portion = rows.find((collection) => collection.policy === row.policy)
          const updated = {
            ...row,
            ...portion,
            tokens: {
              rows: [...row.tokens.rows, ...(portion?.tokens.rows ?? [])],
              cursor: portion?.tokens.cursor,
            },
          }
          // Appending keeps the horizontal reading position and local controls.
          collectionViews.set(updated, view)
          return updated
        },
        onError: (code) => {
          view.errorCode = code
        },
      })
    } finally {
      view.loading = false
    }
  }
}
