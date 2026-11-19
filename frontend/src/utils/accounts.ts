import { type Ref, ref } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

import type { PageVisit } from '@/utils/page'

export const accountTabs = { scope: 'account', ids: ['activity'] } as const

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

export const prepareAccount = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({
    point: `accounts/${route.params.id}`,
    currency: false,
    tabs: { activity: { currency: false } },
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
