<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <h1 class="text-2xl font-medium">
      {{ t('block') }}
      <span class="text-sky-500 dark:text-sky-400">{{ blockNumber(state.data.no) }}</span>
    </h1>
    <dl class="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-s">
      <div class="w-full">
        <dt class="text-slate-500 dark:text-gray-400">{{ t('block.hash') }}</dt>
        <dd class="mt-1 flex items-center gap-1">
          <TextTruncate :text="state.data.hash" class="font-alt" />
          <CopyToClipboard :text="state.data.hash" class="size-6 p-1 text-blue-500 dark:text-sky-400" />
        </dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('time') }}</dt>
        <dd class="mt-1">
          <time :datetime="new Date(state.data.time * 1000).toISOString()">{{ formatDateTime(state.data.time) }}</time>
        </dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('epoch') }}</dt>
        <dd class="mt-1">
          <PageLink
            v-if="state.data.epoch_no !== null"
            :to="{ name: 'epoch', params: { id: state.data.epoch_no } }"
            class="text-sky-500 underline dark:text-cyan-400">
            {{ formatNumber(state.data.epoch_no) }}
          </PageLink>
          <template v-else>–</template>
        </dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('slot') }}</dt>
        <dd class="mt-1">{{ formatNumber(state.data.slot_no) }}</dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('block.size') }}</dt>
        <dd class="mt-1">
          <template v-if="state.data.epoch_slot_no !== null">
            {{ formatBytes(state.data.size) }}
            <PercentFilled v-if="state.data.utilization != null" :ratio="state.data.utilization" class="mt-1" />
          </template>
          <template v-else>–</template>
        </dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('assurance_level') }}</dt>
        <dd class="mt-1">
          {{ t(blockAssuranceLevel(state.data.confirmation)) }}
        </dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('transactions') }}</dt>
        <dd class="mt-1">{{ formatNumber(state.data.tx) }}</dd>
      </div>
    </dl>

    <VTabs
      class="mt-10"
      :tabs="tabs"
      :tab="tab"
      :loading-tab="loadingTab"
      :label="t('block') + ' ' + blockNumber(state.data.no)"
      @select="changeTab">
      <template #transactions>
        <DataList
          view="block.transactions"
          :cols="cols"
          caption="transactions"
          :rows="state.rows ?? []"
          :unique-key="(row) => row.hash"
          :sort-key="state.sorting?.key"
          :sort-dir="state.sorting?.dir"
          @sort="changeSort(state, $event)">
          <template #transaction="{ row }">
            <PageLink
              :to="{ name: 'transaction', params: { id: row.hash } }"
              class="block w-40 max-w-[30vw] font-sans font-medium">
              <TextTruncate :text="row.hash" :copy="row.hash" class="text-sky-500 *:underline dark:text-cyan-400" />
            </PageLink>
          </template>
          <template #block_index="{ row }">{{ formatNumber(row.block_index) }}</template>
          <template v-for="field in amountFields" :key="field" #[field]="{ row }">{{ formatAda(row[field]) }}</template>
          <template #token="{ row }">{{ formatNumber(row.token) }}</template>
          <template #size="{ row }">
            {{ formatBytes(row.size) }}
            <PercentFilled v-if="row.utilization != null" :ratio="row.utilization" class="mt-1" />
          </template>
          <template #script_size="{ row }">{{ formatBytes(row.script_size) }}</template>
        </DataList>
        <PageError
          v-if="state.rows?.length === 0"
          scope="inline"
          :empty-text="t(state.data.tx === 0 ? 'block.no_txs' : 'pending')" />
        <DataPagination class="mt-8 md:mt-12" :has-more="state.cursor?.next" more-only @more="loadMoreRows(state)" />
      </template>
    </VTabs>

    <nav
      v-if="state.data.previous || state.data.next"
      :aria-label="t('blocks')"
      class="mt-12 flex justify-between gap-4 border-t border-sky-100 pt-5 text-sm dark:border-gray-800">
      <PageLink
        v-if="state.data.previous"
        :to="{ name: 'block', params: { id: state.data.previous.hash } }"
        class="text-sky-500 underline dark:text-cyan-400">
        {{ t('block.previous') }} · {{ blockNumber(state.data.previous.no) }}
      </PageLink>
      <PageLink
        v-if="state.data.next"
        :to="{ name: 'block', params: { id: state.data.next.hash } }"
        class="ml-auto text-sky-500 underline dark:text-cyan-400">
        {{ t('block.next') }} · {{ blockNumber(state.data.next.no) }}
      </PageLink>
    </nav>
  </template>
</template>

<script setup lang="ts">
import MenuTransactionsIcon from '@/assets/icons/menu_transactions.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import {
  type BlockItemData,
  type BlockTransactionRow,
  blockAssuranceLevel,
  blockTransactionSortKeyMap,
} from '@/utils/blocks'
import { formatAda, formatBytes, formatDateTime, formatNumber } from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataList from '@/components/DataList.vue'
import DataPagination from '@/components/DataPagination.vue'
import PageError from '@/components/PageError.vue'
import PercentFilled from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import VTabs from '@/components/VTabs.vue'

defineProps<{ state: PageState<BlockItemData, BlockTransactionRow> }>()
const { tab, loadingTab, changeTab, changeSort } = useNavigation()
const tabs = [{ id: 'transactions', name: 'transactions', icon: MenuTransactionsIcon }] as const
const amountFields = ['amount', 'out_sum', 'fee', 'deposit'] as const
const cols = (Object.keys(blockTransactionSortKeyMap) as (keyof typeof blockTransactionSortKeyMap)[]).map((id) => ({
  id,
  name: `table_cols.block.transactions.${id}` as const,
  sort: true,
}))
const blockNumber = (no: number | null) => (no === null ? t('block.genesis') : formatNumber(no))
</script>
