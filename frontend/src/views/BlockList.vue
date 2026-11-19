<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 @3xl:grid-cols-4 @7xl:grid-cols-6">
      <MainCard
        class="border-b-blue-400 dark:border-b-sky-400/50"
        :icon="PyramidIcon"
        icon-class="text-slate-400 *:last:text-blue-500 dark:text-gray-200 dark:*:last:text-sky-500"
        title="block.height"
        :value="formatNumber(state.data.block_height)" />
      <MainCard
        class="border-b-amber-400 dark:border-b-amber-400/50"
        :icon="BlocksIcon"
        icon-class="text-slate-400 *:last:text-amber-500 dark:text-gray-200 dark:*:last:text-yellow-400"
        title="with_tx"
        :value="formatNumber(state.data.block_with_tx)" />
      <MainCard
        class="border-b-green-400 dark:border-b-green-400/50"
        :icon="LoupeIcon"
        icon-class="text-slate-400 *:last:text-green-500 dark:text-gray-200"
        title="avg_per_epoch"
        :value="formatNumber(state.data.avg_block)" />
      <MainCard
        class="border-b-indigo-400 dark:border-b-indigo-400/50"
        :icon="DataCloudIcon"
        icon-class="text-slate-400 *:last:text-indigo-400 dark:text-gray-200 dark:*:last:text-indigo-500"
        title="blocks.size"
        :value="formatBytes(state.data.sum_block_size)" />

      <!-- Keep the final chart layout while chart loading is deferred. -->
      <VCard
        class="col-span-2 row-span-2 sm:flex @3xl:col-span-4 @3xl:col-start-1 @3xl:row-start-2 @7xl:col-start-3 @7xl:row-start-1"
        dark>
        <div class="sm:w-72">
          <div class="h-40" aria-hidden="true" />
          <div class="text-center text-xs leading-4 text-slate-500 capitalize sm:mt-1 dark:text-gray-400">
            {{ t('proto.versions') }}
          </div>
        </div>
        <div class="sm:flex-1">
          <div class="h-40 w-full" aria-hidden="true" />
          <div class="text-center text-xs leading-4 text-slate-500 sm:mt-1 dark:text-gray-400">
            {{ t('blocks.chain_density_24h') }}
          </div>
        </div>
      </VCard>
    </div>

    <h1 class="mt-10 text-2xl font-medium capitalize">{{ t('blocks') }}</h1>
    <div class="mt-2.5 mb-15 text-s text-slate-600 dark:text-gray-400">{{ t('blocks.desc') }}</div>
    <div class="mb-4 flex min-h-8 justify-between">
      <BackgroundIcon
        aria-hidden="true"
        class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 text-sky-800 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    </div>

    <DataList
      :cols="cols"
      caption="blocks"
      :rows="state.rows ?? []"
      :unique-key="(row) => row.hash"
      :sort-key="state.sorting?.key"
      :sort-dir="state.sorting?.dir"
      :sort-handling="state.sortHandling"
      @sort="changeSort(state, $event)">
      <template #block="{ row }">
        <div class="w-40 max-w-[30vw] font-sans font-medium">
          <div class="mb-1 truncate" :title="row.hash">{{ row.hash }}</div>
          <div class="font-normal">{{ row.epoch_no === null ? t('block.genesis') : formatNumber(row.no) }}</div>
        </div>
      </template>
      <template #time="{ row }">
        <time :datetime="new Date(row.time * 1000).toISOString()">{{ formatDateTime(row.time, language) }}</time>
      </template>
      <template #tx="{ row }">{{ formatNumber(row.tx) }}</template>
      <template #size="{ row }">
        {{ formatBytes(row.size) }}
        <div class="mt-1 h-1 overflow-hidden rounded bg-sky-100 dark:bg-gray-800" aria-hidden="true">
          <div
            class="h-full bg-sky-400 dark:bg-cyan-500"
            :style="{ width: Math.min(100, (row.size / 90112) * 100) + '%' }" />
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
          >{{ formatNumber(row.epoch_no) }} /
          <span class="text-xs">{{ formatNumber(row.epoch_slot_no) }}</span></template
        >
      </template>
      <template #tx_amount="{ row }">{{ formatAda(row.tx_amount) }}</template>
      <template #tx_out_sum="{ row }">{{ formatAda(row.tx_out_sum) }}</template>
      <template #tx_fee="{ row }">{{ formatAda(row.tx_fee) }}</template>
      <template #proto_ver="{ row }">{{ row.proto_major }}.{{ row.proto_minor }}</template>
    </DataList>
    <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
    <p v-else-if="state.rows?.length === 0" class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">
      {{ t('search.not_found') }}
    </p>

    <DataPagination
      class="mt-12 md:mt-16"
      :page="page"
      :page-count="state.pageCount"
      :total="state.data.block_height + 1"
      :limit="state.limit"
      :has-more="state.cursor?.next"
      :is-loading-more="state.isLoadingMore"
      :is-loading-rows="state.isLoadingRows"
      :is-loading-limit="state.isLoadingRows && !state.sortHandling"
      @limit="changeLimit(state, $event)"
      @more="loadMoreRows(state)" />
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import BlocksIcon from '@/assets/icons/blocks.svg?component'
import DataCloudIcon from '@/assets/icons/data_cloud.svg?component'
import LoupeIcon from '@/assets/icons/loupe.svg?component'
import BackgroundIcon from '@/assets/icons/menu_blocks.svg?component'
import PyramidIcon from '@/assets/icons/pyramid.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/useNavigation'
import { blockSortKeyMap } from '@/utils/blocks'
import type { BlockData, BlockRow } from '@/utils/blocks'
import { formatAda, formatBytes, formatDateTime, formatNumber } from '@/utils/formatter'
import { loadMoreRows, numberedPage } from '@/utils/page'
import type { PageState } from '@/utils/page'

import DataList from '@/components/DataList.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import NetworkError from '@/components/NetworkError.vue'
import VCard from '@/components/VCard.vue'

defineProps<{ state: PageState<BlockData, BlockRow> }>()
const { route, changeLimit, changeSort } = useNavigation()
const language = computed(() => String(route.value.params.lang || 'en'))
const page = computed(() => numberedPage(route.value.query.page) ?? 1)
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
const cols = columnIds.map((id) => ({
  id,
  name: `table_cols.blocks.${id}` as const,
  sort: Object.hasOwn(blockSortKeyMap, id),
}))
</script>
