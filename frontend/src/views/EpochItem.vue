<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="epoch">
    <div class="grid grid-cols-1 gap-7 text-s sm:grid-cols-2 sm:gap-x-3 sm:gap-y-5 md:gap-x-4 xl:grid-cols-4">
      <div class="order-1 flex min-w-0 flex-col sm:pb-2 xl:pb-3">
        <h1 class="text-2xl font-medium">
          {{ t('epoch') }}
          <span class="text-sky-500 dark:text-sky-400">{{ formatNumber(epoch.no) }}</span>
        </h1>
        <div class="mx-auto my-4 text-center">
          <img :src="getEpochImage(epoch.no)" alt="" class="mx-auto -mb-5 size-20 rounded-md" />
          <span class="rounded bg-gray-800/75 px-1.5 py-0.5 text-2xs leading-4 font-medium text-gray-100">
            {{ epoch.phase }}
          </span>
        </div>
        <div class="relative mx-auto w-full max-w-75">
          <div class="flex h-32">
            <div class="mt-6 opacity-70">{{ t('epoch.start') }}</div>
            <time
              :datetime="new Date(epoch.start * 1000).toISOString()"
              class="absolute top-11 left-0 z-1 text-xs font-medium text-indigo-700 dark:text-indigo-400">
              {{ formatDateTime(epoch.start) }}
            </time>
            <div class="relative min-w-0 flex-1">
              <svg
                role="progressbar"
                :aria-label="`${t('epoch')} ${formatNumber(epoch.no)}`"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="epoch.progress"
                viewBox="0 0 165 128"
                preserveAspectRatio="none"
                fill="none"
                stroke="currentColor"
                class="h-32 w-full">
                <path
                  v-if="epoch.current"
                  :d="timelinePath"
                  pathLength="100"
                  stroke-dasharray="0.5 0.5"
                  class="opacity-50 motion-safe:animate-dash" />
                <path
                  :d="timelinePath"
                  pathLength="100"
                  :stroke-dasharray="`${epoch.progress} 100`"
                  class="stroke-2 text-emerald-500 dark:text-emerald-400" />
                <circle cx="9" cy="26" r="3" class="fill-current stroke-none text-emerald-700 dark:text-emerald-400" />
                <circle
                  cx="157"
                  cy="110"
                  r="3"
                  pathLength="8"
                  :stroke-dasharray="epoch.current ? '1 1' : undefined"
                  :class="epoch.current ? 'opacity-50' : 'fill-current text-emerald-700 dark:text-emerald-400'" />
              </svg>
              <FinishIcon
                v-if="!epoch.current"
                aria-hidden="true"
                class="absolute right-0 bottom-6 size-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div class="self-end">
              <span v-if="epoch.current" class="opacity-70">{{ t('epoch.end') }}</span>
              <ActionStatus v-else status="completed" />
            </div>
          </div>
          <time
            :datetime="new Date(epoch.end * 1000).toISOString()"
            class="block text-right text-xs"
            :class="epoch.current ? 'text-amber-700 dark:text-orange-300' : 'mt-1 opacity-70'">
            {{ formatDateTime(epoch.end) }}
          </time>
          <div v-if="epoch.current" class="absolute top-5 right-3 perspective-normal perspective-origin-bottom-left">
            <I18nT
              keypath="time.left"
              class="block rotate-x-25 -rotate-y-5 rounded-lg border-2 px-2 pt-1 pb-0.5 text-center text-base leading-5 font-bold text-emerald-700 uppercase dark:text-emerald-400">
              <template #time>
                <span class="mb-0.5 -ml-5 block rounded-md bg-violet-600 px-2 py-1 text-gray-100">
                  {{ epoch.remaining }}
                </span>
              </template>
            </I18nT>
          </div>
        </div>
      </div>

      <VCard dark class="order-3">
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="transactions">{{ formatInteger(epoch.tx) }}</DataGridSectionRow>
          <DataGridSectionRow title="output.sum"><TooltipAmount :value="epoch.tx_out_sum" /></DataGridSectionRow>
          <DataGridSectionRow title="amount"><TooltipAmount :value="epoch.tx_amount" /></DataGridSectionRow>
          <DataGridSectionRow title="fees"><TooltipAmount :value="epoch.tx_fee" /></DataGridSectionRow>
        </DataGridSection>
        <DataGridSection header="block.info">
          <DataGridSectionRow title="blocks">{{ formatInteger(epoch.block) }}</DataGridSectionRow>
          <DataGridSectionRow title="blocks.with_tx">{{ formatInteger(epoch.block_with_tx) }}</DataGridSectionRow>
          <DataGridSectionRow title="block.size">
            {{ epoch.block_size === null ? '–' : formatBytes(BigInt(epoch.block_size)) }}
          </DataGridSectionRow>
          <DataGridSectionRow title="block.utilization">
            <PercentFilled
              v-if="epoch.block_size !== null && epoch.block !== null && epoch.params.max_block_size"
              :value="BigInt(epoch.block_size)"
              :max="BigInt(epoch.block) * BigInt(epoch.params.max_block_size)"
              class="my-0.5" />
            <template v-else>–</template>
          </DataGridSectionRow>
        </DataGridSection>
      </VCard>

      <VCard dark class="order-3">
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="market_cap">
            <TooltipAmount
              v-if="epoch.circulating_supply !== null"
              v-bind="getMarketCap(epoch.circulating_supply, epoch.exchange_rate)"
              :currency="dataCurrency" />
            <template v-else>–</template>
          </DataGridSectionRow>
          <DataGridSectionRow title="ada_price">
            {{ formatCurrency(formatPrice(epoch.exchange_rate), dataCurrency) }}
          </DataGridSectionRow>
          <DataGridSectionRow title="supply.circulating"
            ><TooltipAmount :value="epoch.circulating_supply"
          /></DataGridSectionRow>
        </DataGridSection>
        <DataGridSection header="token.info">
          <DataGridSectionRow title="tokens">{{ formatInteger(epoch.token) }}</DataGridSectionRow>
          <DataGridSectionRow title="policies">{{ formatInteger(epoch.token_policy) }}</DataGridSectionRow>
          <DataGridSectionRow title="holders">{{ formatInteger(epoch.token_holder) }}</DataGridSectionRow>
          <DataGridSectionRow title="transactions">{{ formatInteger(epoch.token_tx) }}</DataGridSectionRow>
        </DataGridSection>
      </VCard>

      <VCard dark class="order-3">
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="holders.ada">
            {{
              epoch.account_with_amount === null || epoch.byron_with_amount === null
                ? '–'
                : formatNumber(BigInt(epoch.account_with_amount) + BigInt(epoch.byron_with_amount))
            }}
          </DataGridSectionRow>
          <DataGridSectionRow title="stake.active"><TooltipAmount :value="epoch.stake" /></DataGridSectionRow>
          <DataGridSectionRow title="holders.stake">{{ formatInteger(epoch.delegator_with_stake) }}</DataGridSectionRow>
          <DataGridSectionRow title="holders.with_reward">
            <div
              :class="{
                'font-light italic opacity-50': epoch.account_with_reward === null || epoch.provisionalRewards,
              }">
              {{ epoch.account_with_reward === null ? t('pending') : formatInteger(epoch.account_with_reward) }}
            </div>
          </DataGridSectionRow>
          <DataGridSectionRow title="rewards">
            <div :class="{ 'font-light italic opacity-50': epoch.reward_amount === null || epoch.provisionalRewards }">
              <TooltipAmount v-if="epoch.reward_amount !== null" :value="epoch.reward_amount" />
              <template v-else>{{ t('pending') }}</template>
            </div>
          </DataGridSectionRow>
        </DataGridSection>
        <DataGridSection header="pool.info">
          <DataGridSectionRow title="pools.with_stake">{{ formatInteger(epoch.pool_with_stake) }}</DataGridSectionRow>
          <DataGridSectionRow title="slot.leaders">{{ formatInteger(epoch.pool_with_block) }}</DataGridSectionRow>
          <DataGridSectionRow>
            <template #title>{{ t('registered') }} / {{ t('retired') }}</template>
            {{ formatInteger(epoch.pool_register) }} / {{ formatInteger(epoch.pool_retire) }}
          </DataGridSectionRow>
          <DataGridSectionRow title="pool.fees">
            <div :class="{ 'font-light italic opacity-50': epoch.pool_fee === null || epoch.provisionalRewards }">
              <TooltipAmount v-if="epoch.pool_fee !== null" :value="epoch.pool_fee" />
              <template v-else>{{ t('pending') }}</template>
            </div>
          </DataGridSectionRow>
        </DataGridSection>
      </VCard>

      <div v-if="epoch.nonce" class="order-2 min-w-0 sm:order-4 sm:col-span-2 sm:mt-4 md:mt-5 xl:col-span-4">
        <DataGridSectionHeader class="mb-2 w-fit">
          <span aria-hidden="true" class="mr-1.5 text-sm leading-3.5 opacity-50">#</span>
          {{ t('epoch.nonce') }}
        </DataGridSectionHeader>
        <div class="group/nonce flex w-fit max-w-full items-center gap-1 font-alt text-sm">
          <TextTruncate :text="epoch.nonce" :copy="epoch.nonce" class="text-slate-600 dark:text-gray-300" />
          <CopyToClipboard
            :text="epoch.nonce"
            class="size-6 p-1 text-blue-500 dark:text-sky-400 pointer-fine:opacity-0 pointer-fine:group-focus-within/nonce:opacity-100 pointer-fine:group-hover/nonce:opacity-100" />
        </div>
      </div>
    </div>
    <VTabs
      class="mt-10"
      :tabs="orderedTabs"
      :tab="tab"
      :loading-tab="loadingTab"
      :label="`${t('epoch')} ${formatNumber(epoch.no)}`"
      @reorder="changeTabOrder"
      @select="changeTab($event).catch(console.error)">
      <template #blocks>
        <BlockTable
          view="epoch.blocks"
          :rows="state.tab === 'blocks' ? (state.rows ?? []) : []"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :sorting="state.sorting"
          :sort-handling="state.sortHandling"
          sortable
          @sort="changeSort(state, $event).catch(console.error)" />
        <PageError v-if="state.rowErrorCode || state.rows?.length === 0" :code="state.rowErrorCode" scope="inline" />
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
          view="epoch.transactions"
          :rows="state.tab === 'transactions' ? (state.rows ?? []) : []"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :sorting="state.sorting"
          :sort-handling="state.sortHandling"
          sortable
          @sort="changeSort(state, $event).catch(console.error)" />
        <PageError v-if="state.rowErrorCode || state.rows?.length === 0" :code="state.rowErrorCode" scope="inline" />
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

import FinishIcon from '@/assets/icons/finish.svg?component'
import MenuBlocksIcon from '@/assets/icons/menu_blocks.svg?component'
import MenuTransactionsIcon from '@/assets/icons/menu_transactions.svg?component'

import { t } from '@/i18n'
import { activeCurrency } from '@/i18n/currency'
import { useNavigation } from '@/router/navigation'
import type { BlockRow } from '@/utils/blocks'
import {
  getEpochEndTime,
  getEpochImage,
  getEpochName,
  getEpochStartTime,
  type EpochItemData,
  type epochTabs,
} from '@/utils/epochs'
import {
  formatBytes,
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatInteger,
  formatNumber,
  formatPrice,
  getMarketCap,
} from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'
import type { TransactionRow } from '@/utils/transactions'

import ActionStatus from '@/components/ActionStatus.vue'
import BlockTable from '@/components/BlockTable.vue'
import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataGridSection from '@/components/DataGridSection.vue'
import DataGridSectionHeader from '@/components/DataGridSectionHeader.vue'
import DataGridSectionRow from '@/components/DataGridSectionRow.vue'
import DataPagination from '@/components/DataPagination.vue'
import I18nT from '@/components/I18nT.vue'
import PageError from '@/components/PageError.vue'
import PercentFilled from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'
import TransactionTable from '@/components/TransactionTable.vue'
import VCard from '@/components/VCard.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

type EpochPageState =
  | (PageState<EpochItemData, BlockRow> & { tab: 'blocks' })
  | (PageState<EpochItemData, TransactionRow> & { tab: 'transactions' })
  | (PageState<EpochItemData, never> & { tab?: undefined })

const { state } = defineProps<{ state: EpochPageState }>()
const { tab, loadingTab, tabOrder, changeTab, changeTabOrder, changeSort } = useNavigation()
const dataCurrency = computed(() => state.dataCurrency ?? activeCurrency.value)
const epochLength = import.meta.env.VITE_EPOCH_LENGTH
const timelinePath =
  'M12 26c7-6 24 7 41 0C75 17 42-5 74 3c24 7 20 22 9 23-32 7 49 45-48 48-49 3-45 54 14 32 48-12 29 9 57 2 37-11 29 1 48 3'
const epoch = computed(() => {
  const data = state.data
  if (data) {
    const current = data.no === data.current_epoch_no
    const slot = data.current_epoch_slot_no ?? 0
    return {
      ...data,
      phase: t(`epoch.phase.${getEpochName(data.no)}`),
      start: getEpochStartTime(data.no),
      end: getEpochEndTime(data.no),
      current,
      progress: current ? Math.floor((slot / epochLength) * 100) : 100,
      remaining: current ? formatDuration((epochLength - slot) * import.meta.env.VITE_SLOT_LENGTH) : undefined,
      provisionalRewards: data.no > data.current_epoch_no - 2,
    }
  }
  return undefined
})
const tabs = [
  { id: 'blocks', name: 'blocks', icon: MenuBlocksIcon },
  { id: 'transactions', name: 'transactions', icon: MenuTransactionsIcon },
] as const satisfies readonly Tab<(typeof epochTabs.ids)[number]>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
</script>
