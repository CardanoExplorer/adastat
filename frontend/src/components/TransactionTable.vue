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
      <PageLink
        :to="{ name: 'transaction', params: { id: row.hash } }"
        class="block w-40 max-w-[30vw] font-sans font-medium">
        <TextTruncate :text="row.hash" :copy="row.hash" class="text-sky-500 *:underline dark:text-cyan-400" />
      </PageLink>
    </template>
    <template #time="{ row }"><DataListTime :time="row.time" /></template>
    <template v-for="field of amountFields" :key="field" #[field]="{ row }">
      <TooltipAmount :value="row[field]" />
    </template>
    <template #token="{ row }">{{ formatNumber(row.token) }}</template>
    <template #size="{ row }">
      {{ formatBytes(row.size) }}
      <PercentFilled v-if="row.utilization !== null" :ratio="row.utilization" class="mt-1" />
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
          v-if="view !== 'epoch.transactions'"
          :to="{ name: 'epoch', params: { id: row.epoch_no } }"
          class="font-medium text-sky-500 underline dark:text-cyan-400">
          {{ formatNumber(row.epoch_no) }}
        </PageLink>
        <template v-else>{{ formatNumber(row.epoch_no) }}</template>
        / <span class="text-xs">{{ formatNumber(row.epoch_slot_no) }}</span>
      </template>
    </template>
  </DataList>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import { formatBytes, formatNumber } from '@/utils/formatter'
import type { Sorting } from '@/utils/settings'
import { transactionSortKeyMap, type TransactionRow } from '@/utils/transactions'

import DataList from '@/components/DataList.vue'
import DataListTime from '@/components/DataListTime.vue'
import PercentFilled from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'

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
