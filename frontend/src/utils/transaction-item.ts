import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { blockAssuranceLevel } from '@/utils/blocks'
import type { GovActionType, GovActionVoteRow } from '@/utils/gov-actions'
import type { PageVisit } from '@/utils/page'
import type { Sorting } from '@/utils/settings'
import type { TokenInfo } from '@/utils/tokens'
import { type TransactionRow, getTransactionDirection } from '@/utils/transactions'

import type { TransactionProof } from '@/components/TransactionProof.vue'

type Rows<T> = { rows: T[] }
type StakeAddress = { stake_bech32: string | null; stake_base16: string | null }
type Anchor = { meta_url: string | null; meta_hash: string | null }
type Deposit = { deposit_amount: string | null }
type StakeCertificate = { index: number; stake_bech32: string; stake_base16: string }
type Registration = StakeCertificate & Deposit
type PoolDelegation = StakeCertificate & {
  active_time: number
  amount: string | null
  to_pool_hash: string
  to_pool_bech32: string
  to_pool_name: string | null
  to_pool_ticker: string | null
  from_pool_hash: string | null
  from_pool_bech32: string | null
  from_pool_name: string | null
  from_pool_ticker: string | null
}
type DRepDelegation = StakeCertificate & { bech32: string; given_name: string | null }

type Asset = TokenInfo & { policy: string; decimals: number }
type UtXO = StakeAddress & {
  index: number
  address: string
  address_has_script: boolean
  amount: string
  tokens: Rows<Asset & { quantity: number | string }>
}

export const getUtxoParticipant = (
  row: Pick<UtXO, 'address' | 'address_has_script' | 'stake_bech32'>
): { id: string; kind: 'account' | 'address' | 'script' } => {
  // A payment script can share its stake credential with a wallet or another script.
  if (row.address_has_script) {
    return { id: row.address, kind: 'script' }
  }
  return row.stake_bech32 ? { id: row.stake_bech32, kind: 'account' } : { id: row.address, kind: 'address' }
}

type Withdrawal = { index: number; stake_bech32: string; stake_base16: string; amount: string }
type PoolCertificate = Deposit & {
  index: number
  pool_hash: string
  pool_bech32: string
  pool_name: string | null
  pool_ticker: string | null
}
type PoolUpdate = PoolCertificate &
  Anchor & {
    active_time: number
    margin: string
    fixed_cost: string
    pledge: string
    reward_address_bech32: string
    reward_address_base16: string
    owners: { bech32: string; base16: string }[]
    relays: { relay: string; port: number | null }[]
  }
type PoolRetirement = PoolCertificate & { retiring_time: number }
type TransactionVote = Pick<
  GovActionVoteRow,
  'voter_role' | 'vote' | 'bech32' | 'given_name' | 'pool_name' | 'pool_ticker' | 'json' | 'meta_url' | 'meta_hash'
> & {
  index: number
  voter: string
  image?: string | null
  ga_tx_hash: string
  ga_index: number
  title: string | null
}
type TransactionAction = Anchor &
  Deposit & {
    index: number
    type: GovActionType
    title: string | null
    expiration_epoch: number | null
    deposit_address_base16: string
    deposit_address_bech32: string
  }
export type TransactionItemData = TransactionRow & {
  confirmation: number
  certificate: number
  treasury_donation: string
  inputs: Rows<UtXO & { utxo_hash: string; utxo_index: number }>
  outputs: Rows<UtXO & { data_hash: string | null }>
  withdrawals: Rows<Withdrawal>
  metadata: Rows<{ key: string; data: unknown; size: number }>
  stake_registrations: Rows<Registration>
  stake_deregistrations: Rows<Registration>
  delegations: Rows<PoolDelegation>
  drep_delegations: Rows<DRepDelegation>
  pool_updates: Rows<PoolUpdate>
  pool_retirements: Rows<PoolRetirement>
  drep_registrations: Rows<Deposit & Anchor & { index: number; bech32: string; given_name: string | null }>
  committee: Rows<
    Anchor & {
      index: number
      cold_bech32: string
      hot_bech32: string | null
      hot_hash: string | null
      member: { name: string | null; image: string | null } | null
    }
  >
  gov_actions: Rows<TransactionAction>
  gov_votes: Rows<TransactionVote>
  redeemer: Rows<{ script_hash: string | null }>
  poe?: TransactionProof
  previous?: TransactionRow
  next?: TransactionRow
}

type Balance = Asset & { quantity: bigint }
type Certificate = 'reg' | 'dereg' | 'pool' | 'drep' | 'withdrawal' | 'mint' | 'burn'
type Holder = {
  id: string
  stake: boolean
  amount: bigint
  deposit: bigint
  tokens: Map<string, Balance>
  certificates: Set<Certificate>
}
type SummaryRow = Pick<Holder, 'id' | 'stake' | 'amount'> & {
  tokens: Balance[]
  certificates: Certificate[]
  type: ReturnType<typeof getTransactionDirection>
}
const summarize = (data: TransactionItemData) => {
  const tokens = new Map<string, Balance>(),
    holders = new Map<string, Holder>()
  const holder = (id: string, stake: boolean) => {
    let entry = holders.get(id)
    if (!entry) {
      entry = { id, stake, amount: 0n, deposit: 0n, tokens: new Map(), certificates: new Set() }
      holders.set(id, entry)
    }
    return entry
  }
  const addTokens = (balances: Map<string, Balance>, asset: Asset, quantity: bigint) => {
    const balance = balances.get(asset.fingerprint)
    if (balance) {
      balance.quantity += quantity
    } else {
      balances.set(asset.fingerprint, { ...asset, quantity })
    }
  }
  const addUtxo = (row: UtXO, sign: bigint) => {
    const { id, kind } = getUtxoParticipant(row)
    const entry = holder(id, kind === 'account')
    entry.amount += sign * BigInt(row.amount)
    for (const token of row.tokens.rows) {
      const quantity = sign * BigInt(token.quantity)
      addTokens(entry.tokens, token, quantity)
      addTokens(tokens, token, quantity)
    }
  }
  for (const row of data.inputs.rows) {
    addUtxo(row, -1n)
  }
  for (const row of data.withdrawals.rows) {
    const entry = holder(row.stake_bech32, true)
    entry.amount -= BigInt(row.amount)
    entry.certificates.add('withdrawal')
  }
  for (const row of data.outputs.rows) {
    addUtxo(row, 1n)
  }
  const stakeKeys = [
    ...data.stake_registrations.rows.map((row) => ({ ...row, kind: 'reg' as const })),
    ...data.stake_deregistrations.rows.map((row) => ({ ...row, kind: 'dereg' as const })),
    ...data.delegations.rows.map((row) => ({ ...row, kind: 'pool' as const })),
    ...data.drep_delegations.rows.map((row) => ({ ...row, kind: 'drep' as const })),
  ]
  for (const row of stakeKeys) {
    const entry = holder(row.stake_bech32, true)
    entry.certificates.add(row.kind)
    if ('deposit_amount' in row) {
      entry.deposit += BigInt(row.deposit_amount ?? 0)
    }
  }
  const fee = BigInt(data.fee)
  const summary = [...holders.values()].flatMap<SummaryRow>((entry) => {
    const balances = [...entry.tokens.values()].filter((token) => token.quantity !== 0n)
    const changes = balances.map((token) => {
      const minted = tokens.get(token.fingerprint)!.quantity
      if (token.quantity > 0n && minted > 0n) {
        entry.certificates.add('mint')
      }
      if (token.quantity < 0n && minted < 0n) {
        entry.certificates.add('burn')
      }
      return { quantity: token.quantity, mint_quantity: minted }
    })
    if (!entry.amount && !balances.length && !entry.certificates.size) {
      return []
    }
    return [
      {
        id: entry.id,
        stake: entry.stake,
        amount: entry.amount,
        tokens: balances,
        certificates: [...entry.certificates],
        type: getTransactionDirection(entry.amount, fee, entry.deposit, changes),
      },
    ]
  })
  if (summary.length === 1) {
    summary[0]!.type = 'intra'
  }

  let deposits = 0n,
    refunds = 0n
  for (const group of [
    data.stake_registrations,
    data.stake_deregistrations,
    data.pool_updates,
    data.drep_registrations,
    data.gov_actions,
  ]) {
    for (const { deposit_amount } of group.rows) {
      const amount = BigInt(deposit_amount ?? 0)
      if (amount > 0n) {
        deposits += amount
      } else {
        refunds -= amount
      }
    }
  }
  const assets = [...tokens.values()]
  return {
    summary,
    tokens: assets,
    stakeKeys,
    deposits,
    refunds,
    assurance: blockAssuranceLevel(data.confirmation),
    inputSum: data.inputs.rows.reduce((sum, row) => sum + BigInt(row.amount), 0n),
    withdrawalSum: data.withdrawals.rows.reduce((sum, row) => sum + BigInt(row.amount), 0n),
    minted: assets.filter((asset) => asset.quantity > 0n).length,
    burned: assets.filter((asset) => asset.quantity < 0n).length,
    metadataSize: data.metadata.rows.reduce((sum, row) => sum + row.size, 0),
    scripts: new Set(data.redeemer.rows.map((row) => row.script_hash).filter(Boolean)).size,
    datums: data.outputs.rows.filter((row) => row.data_hash !== null).length,
  } as const
}
const summaries = new WeakMap<TransactionItemData, ReturnType<typeof summarize>>()
export const getTransactionSummary = (data: TransactionItemData) => {
  let summary = summaries.get(data)
  if (!summary) {
    summary = summarize(data)
    summaries.set(data, summary)
  }
  return summary
}

const readRows = {
  summary: (data: TransactionItemData) => getTransactionSummary(data).summary,
  inputs: (data: TransactionItemData) => data.inputs.rows,
  withdrawals: (data: TransactionItemData) => data.withdrawals.rows,
  outputs: (data: TransactionItemData) => data.outputs.rows,
  tokens: (data: TransactionItemData) => getTransactionSummary(data).tokens,
  metadata: (data: TransactionItemData) => data.metadata.rows,
  stake_keys: (data: TransactionItemData) => getTransactionSummary(data).stakeKeys,
  pools: (data: TransactionItemData): (PoolUpdate | PoolRetirement)[] => [
    ...data.pool_updates.rows,
    ...data.pool_retirements.rows,
  ],
  dreps: (data: TransactionItemData) => data.drep_registrations.rows,
  committee: (data: TransactionItemData) => data.committee.rows,
  gov_actions: (data: TransactionItemData) => data.gov_actions.rows,
  votes: (data: TransactionItemData) => data.gov_votes.rows,
}
export type TransactionTab = keyof typeof readRows
export type TransactionRows = { [K in TransactionTab]: ReturnType<(typeof readRows)[K]> }
export const transactionTabs = { scope: 'transaction', ids: Object.keys(readRows) as TransactionTab[] }

// The transaction body is immutable. Display names, token metadata, and vote anchors are enriched by the indexer.
const compareFields: Record<TransactionTab, string[]> = {
  summary: ['id', 'amount', 'tokens', 'certificates', 'type'],
  inputs: ['index', 'tokens'],
  withdrawals: [],
  outputs: ['index', 'tokens'],
  tokens: ['fingerprint', 'quantity', 'name', 'ticker', 'image', 'genuine', 'decimals'],
  metadata: [],
  stake_keys: [
    'index',
    'kind',
    'deposit_amount',
    'amount',
    'to_pool_name',
    'to_pool_ticker',
    'from_pool_hash',
    'from_pool_name',
    'from_pool_ticker',
    'given_name',
  ],
  pools: ['index', 'pool_name', 'pool_ticker', 'deposit_amount'],
  dreps: ['index', 'given_name'],
  committee: ['index', 'member'],
  gov_actions: ['index', 'title'],
  votes: ['index', 'title', 'given_name', 'image', 'pool_name', 'pool_ticker', 'bech32', 'json'],
}
const byIndex = { index: 'index' },
  byAmount = { ...byIndex, amount: 'amount' }
export const transactionTabSortKeys = {
  inputs: byAmount,
  withdrawals: byAmount,
  outputs: byAmount,
  tokens: { quantity: 'quantity' },
  stake_keys: byIndex,
  pools: byIndex,
  dreps: byIndex,
  committee: byIndex,
  gov_actions: byIndex,
  votes: byIndex,
}
const sortRows = (rows: readonly unknown[], { key, dir }: Sorting) => {
  const value = (row: unknown) => BigInt((row as Record<string, number | string | bigint>)[key]!)
  const direction = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const left = value(a),
      right = value(b)
    return left < right ? -direction : left > right ? direction : 0
  })
}
const localRows = Object.fromEntries(
  transactionTabs.ids.map((id) => {
    const keyMap = id !== 'summary' && id !== 'metadata' ? transactionTabSortKeys[id] : undefined
    return [
      id,
      {
        identity: (data: unknown) => (data as TransactionItemData).hash,
        rows: (data: unknown) => readRows[id](data as TransactionItemData),
        compareFields: compareFields[id],
        sorting: keyMap && { scope: `transactions.${id}`, keyMap, sortRows },
      },
    ]
  })
)
export const prepareTransaction = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({ point: `transactions/${String(route.params.id).toLowerCase()}`, currency: false, localRows })
