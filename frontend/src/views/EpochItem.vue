<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <h1 class="text-2xl font-medium">
      {{ t('epoch') }}
      <span class="text-sky-500 dark:text-sky-400">{{ formatNumber(state.data.no) }}</span>
    </h1>
    <p class="mt-2 text-s text-slate-600 dark:text-gray-400">
      {{ t('ada_price') }}: {{ formatCurrency(formatPrice(state.data.exchange_rate), dataCurrency) }}
    </p>
    <VTabs
      class="mt-10"
      :tabs="orderedTabs"
      :tab="tab"
      :loading-tab="loadingTab"
      :label="`${t('epoch')} ${formatNumber(state.data.no)}`"
      @reorder="changeTabOrder"
      @select="changeTab($event).catch(console.error)">
      <template #blocks>
        <BlockTable
          :rows="state.tab === 'blocks' ? (state.rows ?? []) : []"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :sorting="state.sorting"
          :sort-handling="state.sortHandling"
          sortable
          @sort="changeSort(state, $event).catch(console.error)" />
        <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
        <p v-else-if="state.rows?.length === 0" class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">
          {{ t('search.not_found') }}
        </p>
        <DataPagination
          class="mt-8 md:mt-12"
          :has-more="state.cursor?.next"
          :is-loading-more="state.isLoadingMore"
          :is-loading-rows="state.isLoadingRows"
          more-only
          @more="loadMoreRows(state).catch(console.error)" />
      </template>
      <template #transactions>
        <TransactionTable
          :rows="state.tab === 'transactions' ? (state.rows ?? []) : []"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :sorting="state.sorting"
          :sort-handling="state.sortHandling"
          sortable
          @sort="changeSort(state, $event).catch(console.error)" />
        <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
        <p v-else-if="state.rows?.length === 0" class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">
          {{ t('search.not_found') }}
        </p>
        <DataPagination
          class="mt-8 md:mt-12"
          :has-more="state.cursor?.next"
          :is-loading-more="state.isLoadingMore"
          :is-loading-rows="state.isLoadingRows"
          more-only
          @more="loadMoreRows(state).catch(console.error)" />
      </template>
    </VTabs>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import MenuBlocksIcon from '@/assets/icons/menu_blocks.svg?component'
import MenuTransactionsIcon from '@/assets/icons/menu_transactions.svg?component'

import { t } from '@/i18n'
import { activeCurrency } from '@/i18n/currency'
import { useNavigation } from '@/router/navigation'
import type { BlockRow } from '@/utils/blocks'
import type { EpochItemData, epochTabs } from '@/utils/epochs'
import { formatCurrency, formatNumber, formatPrice } from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'
import type { TransactionRow } from '@/utils/transactions'

import BlockTable from '@/components/BlockTable.vue'
import DataPagination from '@/components/DataPagination.vue'
import NetworkError from '@/components/NetworkError.vue'
import TransactionTable from '@/components/TransactionTable.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

type EpochPageState =
  | (PageState<EpochItemData, BlockRow> & { tab: 'blocks' })
  | (PageState<EpochItemData, TransactionRow> & { tab: 'transactions' })
  | (PageState<EpochItemData, never> & { tab?: undefined })

const { state } = defineProps<{ state: EpochPageState }>()
const { tab, loadingTab, tabOrder, changeTab, changeTabOrder, changeSort } = useNavigation()
const dataCurrency = computed(() => state.dataCurrency ?? activeCurrency.value)
const tabs = [
  { id: 'blocks', name: 'blocks', icon: MenuBlocksIcon },
  { id: 'transactions', name: 'transactions', icon: MenuTransactionsIcon },
] as const satisfies readonly Tab<(typeof epochTabs.ids)[number]>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
</script>
