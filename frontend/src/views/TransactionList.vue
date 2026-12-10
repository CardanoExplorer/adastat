<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 @3xl:grid-cols-4">
      <MainCard
        class="border-b-blue-400 dark:border-b-sky-400/50"
        :icon="BlocksIcon"
        icon-class="text-slate-400 *:last:text-blue-500 dark:text-gray-200 dark:*:last:text-sky-500"
        title="transactions.total">
        <template #value><CountUp :value="state.data.tx" /></template>
      </MainCard>
      <MainCard
        class="border-b-amber-400 dark:border-b-amber-400/50"
        :icon="PyramidIcon"
        icon-class="text-slate-400 *:last:text-amber-500 dark:text-gray-200 dark:*:last:text-yellow-400"
        title="current_load"
        :value="formatUnit(formatNumber(state.data.live_load * 100), '%')" />
      <MainCard
        class="border-b-up-400 dark:border-b-up-400/50"
        :icon="LoupeIcon"
        icon-class="text-slate-400 *:last:text-green-500 dark:text-gray-200"
        title="avg_per_epoch"
        :value="formatNumber(state.data.avg_tx)" />
      <MainCard
        class="border-b-indigo-400 dark:border-b-indigo-400/50"
        :icon="CoinsIcon"
        icon-class="text-slate-400 *:last:text-indigo-400 dark:text-gray-200 dark:*:last:text-indigo-500"
        title="fees.total"
        :value="formatShortAmount(state.data.tx_fee)" />
    </div>

    <h1 class="mt-10 text-2xl font-medium capitalize">{{ t('transactions') }}</h1>
    <div class="mt-2.5 mb-15 text-s text-slate-600 dark:text-gray-400">{{ t('transactions.desc') }}</div>
    <div class="mb-4 flex min-h-8 justify-between">
      <BackgroundIcon
        aria-hidden="true"
        class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 text-sky-800 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    </div>

    <TransactionTable
      view="transactions"
      :rows="state.rows ?? []"
      :loading="state.isLoadingRows && state.rows === undefined"
      :sorting="state.sorting"
      :sort-handling="state.sortHandling"
      sortable
      @sort="changeSort(state, $event)" />
    <PageError v-if="state.rowErrorCode || state.rows?.length === 0" :code="state.rowErrorCode" scope="list" />
    <DataPagination
      class="mt-12 md:mt-16"
      :page="page"
      :page-count="state.pageCount"
      :total="state.data.tx"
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
import CoinsIcon from '@/assets/icons/coins.svg?component'
import LoupeIcon from '@/assets/icons/loupe.svg?component'
import BackgroundIcon from '@/assets/icons/menu_transactions.svg?component'
import PyramidIcon from '@/assets/icons/pyramid.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatNumber, formatShortAmount, formatUnit } from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'
import type { TransactionData, TransactionRow } from '@/utils/transactions'

import CountUp from '@/components/CountUp.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import PageError from '@/components/PageError.vue'
import TransactionTable from '@/components/TransactionTable.vue'

defineProps<{ state: PageState<TransactionData, TransactionRow> }>()
const { page, changeLimit, changeSort } = useNavigation()
</script>
