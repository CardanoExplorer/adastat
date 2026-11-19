import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { ApiError, type ApiResponse } from '@/utils/api'
import { formatRatioPercent } from '@/utils/formatter'
import { type PageVisit, numberedPage } from '@/utils/page'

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

export const govActionSortKeyMap = { submission_time: 'submission_time', expiry_epoch: 'expiry_epoch' }

const validateGovActions = (response: ApiResponse, withRows: boolean) => {
  const data = response.data as Record<string, unknown>
  const isNumber = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  const isAmount = (value: unknown) => typeof value === 'string' && /^\d+$/.test(value)
  if (
    !['total', 'active', 'ratified'].every((key) => isNumber(data[key])) ||
    typeof data.type_totals !== 'object' ||
    data.type_totals === null ||
    Array.isArray(data.type_totals) ||
    !Object.values(data.type_totals).every(isNumber)
  ) {
    throw new ApiError(500)
  }
  if (
    withRows &&
    (!Array.isArray(response.rows) ||
      !response.rows.every((value) => {
        if (typeof value !== 'object' || value === null) {
          return false
        }
        const row = value as Record<string, unknown>
        return (
          typeof row.tx_hash === 'string' &&
          (row.title === null || typeof row.title === 'string') &&
          govActionTypes.some((type) => type === row.type) &&
          ['index', 'expiry_epoch'].every((key) => isNumber(row[key])) &&
          ['ratified_epoch', 'enacted_epoch', 'dropped_epoch', 'expired_epoch'].every(
            (key) => row[key] === null || isNumber(row[key])
          ) &&
          ['submission_time', 'cc_active', 'cc_yes', 'cc_no', 'cc_quorum_numerator', 'cc_quorum_denominator'].every(
            (key) => row[key] == null || isNumber(row[key])
          ) &&
          ['withdrawal_amount', 'drep_active_stake', 'drep_yes_stake', 'pool_active_stake', 'pool_yes_stake'].every(
            (key) => row[key] == null || isAmount(row[key])
          ) &&
          ['drep_threshold', 'pool_threshold'].every(
            (key) =>
              row[key] == null ||
              (typeof row[key] === 'number' && Number.isFinite(row[key]) && row[key] >= 0 && row[key] <= 1)
          )
        )
      }) ||
      (response.cursor !== undefined &&
        (typeof response.cursor !== 'object' ||
          response.cursor === null ||
          typeof response.cursor.after !== 'string' ||
          response.cursor.after.length === 0 ||
          typeof response.cursor.next !== 'boolean')))
  ) {
    throw new ApiError(500)
  }
}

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
        validate: validateGovActions,
      })
}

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
