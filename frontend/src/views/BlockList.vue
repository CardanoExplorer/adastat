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

    <BlockTable
      :rows="state.rows ?? []"
      :loading="state.isLoadingRows && state.rows === undefined"
      :sorting="state.sorting"
      :sort-handling="state.sortHandling"
      sortable
      @sort="changeSort(state, $event)" />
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
      :is-loading-limit="state.isLoadingLimit"
      @limit="changeLimit(state, $event)"
      @more="loadMoreRows(state)" />
  </template>
</template>

<script setup lang="ts">
import BlocksIcon from '@/assets/icons/blocks.svg?component'
import DataCloudIcon from '@/assets/icons/data_cloud.svg?component'
import LoupeIcon from '@/assets/icons/loupe.svg?component'
import BackgroundIcon from '@/assets/icons/menu_blocks.svg?component'
import PyramidIcon from '@/assets/icons/pyramid.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import type { BlockData, BlockRow } from '@/utils/blocks'
import { formatBytes, formatNumber } from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'

import BlockTable from '@/components/BlockTable.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import NetworkError from '@/components/NetworkError.vue'
import VCard from '@/components/VCard.vue'

defineProps<{ state: PageState<BlockData, BlockRow> }>()
const { page, changeLimit, changeSort } = useNavigation()
</script>
