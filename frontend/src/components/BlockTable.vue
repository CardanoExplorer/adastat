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
        <TextTruncate :text="row.hash" :copy="row.hash" class="mb-1 text-sky-500 *:underline dark:text-cyan-400" />
        <div class="font-normal">{{ row.epoch_no === null ? t('block.genesis') : formatNumber(row.no) }}</div>
      </PageLink>
    </template>
    <template #time="{ row }"><DataListTimeAgo :time="row.time" /></template>
    <template #tx="{ row }">{{ formatNumber(row.tx) }}</template>
    <template #size="{ row }">
      {{ formatBytes(row.size) }}
      <PercentFilled v-if="row.utilization != null" :ratio="row.utilization" class="mt-1" />
    </template>
    <template #pool="{ row }">
      <DataListPool :hash="row.pool_hash" :bech32="row.pool_bech32" :name="row.pool_name" :ticker="row.pool_ticker" />
    </template>
    <template #slot_no="{ row }">{{ formatNumber(row.slot_no) }}</template>
    <template #epoch_slot="{ row }">
      <template v-if="row.epoch_no === null">–</template>
      <template v-else>
        <PageLink
          v-if="view === 'blocks'"
          :to="{ name: 'epoch', params: { id: row.epoch_no } }"
          class="font-medium text-sky-500 underline dark:text-cyan-400">
          {{ formatNumber(row.epoch_no) }}
        </PageLink>
        <template v-else>{{ formatNumber(row.epoch_no) }}</template>
        / <span class="text-xs">{{ formatNumber(row.epoch_slot_no) }}</span>
      </template>
    </template>
    <template #tx_amount="{ row }"><TooltipAmount :value="row.tx_amount" /></template>
    <template #tx_out_sum="{ row }"><TooltipAmount :value="row.tx_out_sum" /></template>
    <template #tx_fee="{ row }"><TooltipAmount :value="row.tx_fee" /></template>
    <template #proto_ver="{ row }">{{ row.proto_major }}.{{ row.proto_minor }}</template>
  </DataList>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import { blockSortKeyMap, type BlockRow } from '@/utils/blocks'
import { formatBytes, formatNumber } from '@/utils/formatter'
import type { Sorting } from '@/utils/settings'

import DataList from '@/components/DataList.vue'
import DataListPool from '@/components/DataListPool.vue'
import DataListTimeAgo from '@/components/DataListTimeAgo.vue'
import PercentFilled from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'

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
