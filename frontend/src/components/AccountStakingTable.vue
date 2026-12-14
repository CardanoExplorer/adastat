<template>
  <DataList
    view="account.staking"
    :cols="cols"
    caption="staking"
    :rows="rows"
    :loading="loading"
    :unique-key="(row) => `${row.earned_epoch_no}:${row.pool_hash ?? ''}:${row.type ?? ''}`"
    :sort-key="sorting?.key"
    :sort-dir="sorting?.dir"
    :sort-handling="sortHandling"
    @sort="emit('sort', $event)">
    <template #epoch="{ row }">{{ formatNumber(row.earned_epoch_no) }}</template>
    <template #stake="{ row }">{{ formatAda(row.stake) }}</template>
    <template #amount="{ row }">
      <div :class="{ 'font-light italic opacity-70': isPending(row) }">
        {{ formatAda(row.amount) }}
        <div v-if="isPending(row)" class="mt-1">
          <span class="text-xs">{{ t('pending') }}</span>
        </div>
      </div>
    </template>
    <template #apr="{ row }">
      <div :class="{ 'font-light italic opacity-70': isPending(row) }">{{ formatApr(row) }}</div>
    </template>
    <template #pool="{ row }">
      <div v-if="row.pool_hash" class="flex max-w-52 gap-2.5 font-sans md:max-w-60">
        <VImg
          :src="row.pool_bech32 ? `/images/pools/${row.pool_bech32}.webp` : undefined"
          :alt="poolName(row)"
          class="my-0.5 size-10 shrink-0 rounded-md" />
        <div class="min-w-0">
          <div class="mb-1 flex h-lh items-center gap-1">
            <span class="truncate font-medium" :title="poolName(row)">{{ poolName(row) }}</span>
            <CopyToClipboard
              :text="row.pool_bech32 ?? row.pool_hash"
              class="size-6 p-1 text-blue-500 dark:text-sky-400" />
          </div>
          <div v-if="row.pool_ticker?.trim()" class="truncate uppercase" :title="row.pool_ticker.trim()">
            <span class="text-xs">{{ row.pool_ticker.trim() }}</span>
          </div>
        </div>
      </div>
    </template>
  </DataList>
</template>

<script setup lang="ts">
import { t } from '@/i18n'
import { type AccountStakingRow, accountStakingSortKeyMap } from '@/utils/accounts'
import { formatAda, formatNumber, formatRatioPercent } from '@/utils/formatter'
import type { Sorting } from '@/utils/settings'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataList from '@/components/DataList.vue'
import VImg from '@/components/VImg.vue'

defineProps<{ rows: AccountStakingRow[]; loading?: boolean; sorting?: Sorting; sortHandling?: string }>()
const emit = defineEmits<{ sort: [key: string] }>()
const cols = (['epoch', 'stake', 'amount', 'apr', 'pool'] as const).map((id) => ({
  id,
  name: `table_cols.account.staking.${id}` as const,
  sort: Object.hasOwn(accountStakingSortKeyMap, id),
}))
const isPending = (row: AccountStakingRow) => !row.time && BigInt(row.amount ?? 0) > 0n
const poolName = (row: AccountStakingRow) => row.pool_name?.trim() || row.pool_bech32 || row.pool_hash || ''
const formatApr = (row: AccountStakingRow) => {
  if (row.type === 'member') {
    const stake = BigInt(row.stake ?? 0),
      amount = BigInt(row.amount ?? 0)
    // Preserve main's compounded 365 / 5 epochs with exact amounts and rounding.
    const principal = stake ** 73n
    return formatRatioPercent((stake + amount) ** 73n - principal, principal, 2)
  }
  return '–'
}
</script>
