import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { formatRatioPercent } from '@/utils/formatter'
import { type PageVisit, numberedPage } from '@/utils/page'
import type { VoteMetadata } from '@/utils/votes'

export const govActionTypes = [
  'parameterchange',
  'hardforkinitiation',
  'treasurywithdrawals',
  'noconfidence',
  'newcommittee',
  'newconstitution',
  'infoaction',
] as const
export type GovActionType = (typeof govActionTypes)[number]

export type GovActionData = {
  total: number
  active: number
  ratified: number
  type_totals: Partial<Record<GovActionType, number>>
}

export type GovActionRow = {
  tx_hash: string
  index: number
  title: string | null
  type: GovActionType
  expiry_epoch: number
  ratified_epoch: number | null
  enacted_epoch: number | null
  dropped_epoch: number | null
  expired_epoch: number | null
  submission_time?: number
  withdrawal_amount?: string
  cc_active?: number | null
  cc_yes?: number
  cc_no?: number
  cc_quorum_numerator?: number
  cc_quorum_denominator?: number
  drep_active_stake?: string | null
  drep_yes_stake?: string | null
  drep_threshold?: number
  pool_active_stake?: string | null
  pool_yes_stake?: string | null
  pool_threshold?: number
}

export type GovActionItemData = Pick<
  GovActionRow,
  | 'tx_hash'
  | 'index'
  | 'title'
  | 'type'
  | 'expiry_epoch'
  | 'ratified_epoch'
  | 'enacted_epoch'
  | 'dropped_epoch'
  | 'expired_epoch'
> & {
  bech32: string
  withdrawal_recipients?: { base16: string; bech32: string; amount: string }[]
}

export type GovActionVoterRow = {
  role: 'drep' | 'spo'
  name: string | null
  ticker?: string | null
  bech32: string
  voting_power: string
  vote: 'yes' | 'no' | 'abstain' | null
  tx_hash: string | null
  tx_index: number | null
  tx_time: number | null
  meta_url: string | null
  meta_hash: string | null
  json: VoteMetadata | null
}

export type GovActionVoteRow = Pick<
  GovActionVoterRow,
  'bech32' | 'voting_power' | 'meta_url' | 'meta_hash' | 'json'
> & {
  voter_role: 'drep' | 'spo' | 'constitutionalcommittee'
  given_name?: string | null
  pool_name?: string | null
  pool_ticker?: string | null
  vote: NonNullable<GovActionVoterRow['vote']>
  tx_hash: string
  tx_index: number
  tx_time: number
  invalidation:
    | { reason: 'late' | 'deregistered' }
    | { reason: 'superseded'; vote: Capitalize<NonNullable<GovActionVoterRow['vote']>> }
    | null
}

export const govActionTabs = {
  scope: 'gov_action',
  ids: ['voters', 'votes', 'recipients'],
  availableWhen: {
    recipients: (data: unknown) => Array.isArray((data as GovActionItemData).withdrawal_recipients),
  },
} as const
export const govActionSortKeyMap = { submission_time: 'submission_time', expiry_epoch: 'expiry_epoch' }
export const govActionTabSortKeyMaps = {
  voters: { voting_power: 'voting_power' },
  votes: { tx: 'tx_time', voting_power: 'voting_power' },
}
export const govActionVoterFilters = {
  role: ['spo', 'drep'],
  vote: ['yes', 'no', 'abstain', 'not_voted'],
} as const

export const prepareGovActions = (visit: PageVisit, route: RouteLocationNormalizedLoaded) => {
  const page = numberedPage(route.query.page)
  return page === undefined
    ? visit.notFound()
    : visit.prepareList({
        point: 'gov_actions',
        currency: { main: false, rows: false },
        query: { rows: 'gov_actions', page },
        sorting: { scope: 'governances', keyMap: govActionSortKeyMap },
        filters: { scope: 'governances', options: { rows: govActionTypes } },
      })
}

export const prepareGovAction = (visit: PageVisit, route: RouteLocationNormalizedLoaded) =>
  visit.prepareMain({
    point: `gov_actions/${route.params.id}`,
    currency: false,
    tabs: {
      voters: {
        currency: false,
        sorting: { scope: 'governances.voters', keyMap: govActionTabSortKeyMaps.voters },
        filters: (data) => ({
          scope: `governances.${(data as GovActionItemData).bech32}.voters`,
          options: govActionVoterFilters,
        }),
      },
      votes: {
        currency: false,
        sorting: { scope: 'governances.votes', keyMap: govActionTabSortKeyMaps.votes },
      },
    },
  })

export type GovActionStatus =
  'active' | 'ratified' | 'enacted' | 'expired' | 'failed' | 'closed' | 'completed' | 'invalidated'

export const getGovActionStatus = (row: GovActionRow): GovActionStatus => {
  if (row.ratified_epoch !== null) {
    return row.enacted_epoch !== null ? 'enacted' : 'ratified'
  }
  if (row.expired_epoch !== null) {
    return row.type === 'infoaction'
      ? row.dropped_epoch !== null
        ? 'completed'
        : 'closed'
      : row.dropped_epoch !== null
        ? 'failed'
        : 'expired'
  }
  return row.dropped_epoch !== null ? 'invalidated' : 'active'
}

export const getCommitteeVote = (row: GovActionRow) => {
  if (
    row.cc_active == null ||
    row.cc_yes == null ||
    row.cc_no == null ||
    row.cc_quorum_numerator == null ||
    row.cc_quorum_denominator == null
  ) {
    return
  }
  const active = BigInt(row.cc_active),
    yes = BigInt(row.cc_yes),
    no = BigInt(row.cc_no)
  const numerator = BigInt(row.cc_quorum_numerator),
    denominator = BigInt(row.cc_quorum_denominator)
  const status: 'confirmed' | 'rejected' | 'pending' =
    active === 0n || denominator === 0n || yes * denominator >= active * numerator
      ? 'confirmed'
      : no * denominator > active * (denominator - numerator) ||
          row.expired_epoch !== null ||
          row.ratified_epoch !== null
        ? 'rejected'
        : 'pending'
  return { status, percent: formatRatioPercent(yes, active, 0), progress: voteProgress(yes, active) }
}

const voteProgress = (yes: bigint, active: bigint) => {
  // Convert only a bounded display ratio, never stake quantities, to Number.
  return active === 0n ? 0 : yes >= active ? 100 : Number((yes * 10_000n) / active) / 100
}

export const getStakeVote = (row: GovActionRow, voter: 'drep' | 'pool') => {
  const activeStake = row[`${voter}_active_stake`],
    yesStake = row[`${voter}_yes_stake`],
    threshold = row[`${voter}_threshold`]
  if (activeStake == null || yesStake == null || threshold == null) {
    return
  }
  const active = BigInt(activeStake),
    yes = BigInt(yesStake)
  // Compare against the API threshold's decimal representation without rounding stakes.
  const [coefficient = '0', exponent = '0'] = threshold.toString().split('e')
  const scale = (coefficient.split('.')[1]?.length ?? 0) - Number(exponent)
  const numerator = BigInt(coefficient.replace('.', '')) * 10n ** BigInt(Math.max(0, -scale))
  const denominator = 10n ** BigInt(Math.max(0, scale))
  const approved =
    row.type === 'infoaction'
      ? yes * 2n > active
      : active > 0n
        ? yes * denominator >= active * numerator
        : threshold === 0
  return {
    approved,
    percent: formatRatioPercent(yes, active, yes * 10n < active ? 2 : 1),
    progress: voteProgress(yes, active),
  }
}

export const getVotingDeadline = (row: GovActionRow) => {
  const epoch = (row.ratified_epoch ?? row.expired_epoch ?? row.dropped_epoch ?? row.expiry_epoch) - 1
  return {
    epoch,
    time:
      import.meta.env.VITE_NETWORK_START_TIME +
      (epoch + 1) * import.meta.env.VITE_EPOCH_LENGTH * import.meta.env.VITE_SLOT_LENGTH -
      import.meta.env.VITE_SLOT_LENGTH,
  }
}
