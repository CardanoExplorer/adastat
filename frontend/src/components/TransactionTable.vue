<template>
  <DataList
    :view="view"
    :cols="cols"
    caption="transactions"
    :rows="rows"
    :loading="loading"
    :unique-key="(row) => row.hash"
    :sort-key="sorting?.key"
    :sort-dir="sorting?.dir"
    :sort-handling="sortHandling"
    @sort="emit('sort', $event)">
    <template #transaction="{ row }">
      <div class="w-40 max-w-[30vw] truncate font-sans font-medium" :title="row.hash">{{ row.hash }}</div>
    </template>
    <template #time="{ row }">
      <time :datetime="new Date(row.time * 1000).toISOString()">{{ formatDateTime(row.time) }}</time>
    </template>
    <template v-for="field of amountFields" :key="field" #[field]="{ row }">{{ formatAda(row[field]) }}</template>
    <template #token="{ row }">{{ formatNumber(row.token) }}</template>
    <template #size="{ row }">
      {{ formatBytes(row.size) }}
      <div
        v-if="row.utilization != null"
        class="mt-1 h-1 overflow-hidden rounded bg-sky-100 dark:bg-gray-800"
        aria-hidden="true">
        <div class="h-full bg-sky-400 dark:bg-cyan-500" :style="{ width: row.utilization * 100 + '%' }" />
      </div>
    </template>
    <template #script_size="{ row }">{{ formatBytes(row.script_size) }}</template>
    <template #block_index="{ row }">
      <PageLink
        :to="{ name: 'block', params: { id: row.block_hash } }"
        class="font-medium text-sky-500 underline dark:text-cyan-400">
        {{ row.epoch_no === null ? t('block.genesis') : formatNumber(row.block_no) }}
      </PageLink>
      /
      <span class="text-xs">{{ row.epoch_no === null ? '–' : formatNumber(row.block_index) }}</span>
    </template>
    <template #slot_no="{ row }">{{ formatNumber(row.slot_no) }}</template>
    <template #epoch_slot="{ row }">
      <template v-if="row.epoch_no === null">–</template>
      <template v-else>
        <PageLink
          :to="{ name: 'epoch', params: { id: row.epoch_no } }"
          class="font-medium text-sky-500 underline dark:text-cyan-400">
          {{ formatNumber(row.epoch_no) }}
        </PageLink>
        / <span class="text-xs">{{ formatNumber(row.epoch_slot_no) }}</span>
      </template>
    </template>
  </DataList>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import { formatAda, formatBytes, formatDateTime, formatNumber } from '@/utils/formatter'
import type { Sorting } from '@/utils/settings'
import { transactionSortKeyMap, type TransactionRow } from '@/utils/transactions'

import DataList from '@/components/DataList.vue'

const { sortable } = defineProps<{
  view: string
  rows: TransactionRow[]
  loading?: boolean
  sorting?: Sorting
  sortHandling?: string
  sortable?: boolean
}>()
const emit = defineEmits<{ sort: [key: string] }>()
const amountFields = ['amount', 'out_sum', 'fee', 'deposit'] as const
const columnIds = [
  'transaction',
  'time',
  ...amountFields,
  'token',
  'size',
  'script_size',
  'block_index',
  'slot_no',
  'epoch_slot',
] as const
const cols = computed(() =>
  columnIds.map((id) => ({
    id,
    name: `table_cols.transactions.${id}` as const,
    sort: sortable && Object.hasOwn(transactionSortKeyMap, id),
  }))
)
</script>
