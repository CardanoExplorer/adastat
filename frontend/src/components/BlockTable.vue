<template>
  <DataList
    :view="view"
    :cols="cols"
    caption="blocks"
    :rows="rows"
    :loading="loading"
    :unique-key="(row) => row.hash"
    :sort-key="sorting?.key"
    :sort-dir="sorting?.dir"
    :sort-handling="sortHandling"
    @sort="emit('sort', $event)">
    <template #block="{ row }">
      <PageLink :to="{ name: 'block', params: { id: row.hash } }" class="block w-40 max-w-[30vw] font-sans font-medium">
        <div class="mb-1 truncate text-sky-500 underline dark:text-cyan-400" :title="row.hash">{{ row.hash }}</div>
        <div class="font-normal">{{ row.epoch_no === null ? t('block.genesis') : formatNumber(row.no) }}</div>
      </PageLink>
    </template>
    <template #time="{ row }">
      <time :datetime="new Date(row.time * 1000).toISOString()">{{ formatDateTime(row.time) }}</time>
    </template>
    <template #tx="{ row }">{{ formatNumber(row.tx) }}</template>
    <template #size="{ row }">
      {{ formatBytes(row.size) }}
      <div
        v-if="row.utilization != null"
        class="mt-1 h-1 overflow-hidden rounded bg-sky-100 dark:bg-gray-800"
        aria-hidden="true">
        <div class="h-full bg-sky-400 dark:bg-cyan-500" :style="{ width: row.utilization * 100 + '%' }" />
      </div>
    </template>
    <template #pool="{ row }">
      <div class="max-w-48 truncate font-sans" :title="row.pool_name ?? row.pool_bech32 ?? undefined">
        {{ row.pool_name ?? row.pool_bech32 ?? '–' }}
      </div>
      <div v-if="row.pool_ticker" class="mt-1 text-xs text-slate-500 dark:text-gray-400">{{ row.pool_ticker }}</div>
    </template>
    <template #slot_no="{ row }">{{ formatNumber(row.slot_no) }}</template>
    <template #epoch_slot="{ row }">
      <template v-if="row.epoch_no === null">–</template>
      <template v-else
        >{{ formatNumber(row.epoch_no) }} / <span class="text-xs">{{ formatNumber(row.epoch_slot_no) }}</span></template
      >
    </template>
    <template #tx_amount="{ row }">{{ formatAda(row.tx_amount) }}</template>
    <template #tx_out_sum="{ row }">{{ formatAda(row.tx_out_sum) }}</template>
    <template #tx_fee="{ row }">{{ formatAda(row.tx_fee) }}</template>
    <template #proto_ver="{ row }">{{ row.proto_major }}.{{ row.proto_minor }}</template>
  </DataList>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import { blockSortKeyMap, type BlockRow } from '@/utils/blocks'
import { formatAda, formatBytes, formatDateTime, formatNumber } from '@/utils/formatter'
import type { Sorting } from '@/utils/settings'

import DataList from '@/components/DataList.vue'

const { sortable } = defineProps<{
  view: string
  rows: BlockRow[]
  loading?: boolean
  sorting?: Sorting
  sortHandling?: string
  sortable?: boolean
}>()
const emit = defineEmits<{ sort: [key: string] }>()
const columnIds = [
  'block',
  'time',
  'tx',
  'size',
  'pool',
  'slot_no',
  'epoch_slot',
  'tx_amount',
  'tx_out_sum',
  'tx_fee',
  'proto_ver',
] as const
const cols = computed(() =>
  columnIds.map((id) => ({
    id,
    name: `table_cols.blocks.${id}` as const,
    sort: sortable && Object.hasOwn(blockSortKeyMap, id),
  }))
)
</script>
