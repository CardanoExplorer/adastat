<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 @3xl:grid-cols-4">
      <MainCard
        class="relative overflow-hidden border-b-blue-400 dark:border-b-sky-400/50"
        title="epoch.current"
        :value="formatNumber(state.data.epoch_no)">
        <template #icon>
          <div class="h-9 w-12 overflow-hidden rounded-md">
            <img
              :src="getEpochImage(state.data.epoch_no)"
              :alt="t(`epoch.phase.${getEpochName(state.data.epoch_no)}`)"
              class="h-12 w-12" />
          </div>
        </template>
        <template #desc>
          <div class="my-0.5 flex-1 text-2xs leading-4">
            <span
              class="rounded-sx bg-blue-50 box-decoration-clone p-1 py-0.5 text-slate-700 dark:bg-blue-500/10 dark:text-gray-300"
              >{{ t(`epoch.phase.${getEpochName(state.data.epoch_no)}`) }}</span
            >
          </div>
        </template>
      </MainCard>
      <MainCard
        class="border-b-amber-400 dark:border-b-amber-400/50"
        title="slot.epoch"
        :value="formatNumber(state.data.epoch_slot_no ?? 0)">
        <template #icon>
          <div
            class="rounded-2xl bg-conic from-amber-500 to-slate-200 to-0% dark:from-yellow-400 dark:to-gray-600"
            :style="{ '--tw-gradient-from-position': ((state.data.epoch_slot_no ?? 0) / epochLength) * 100 + '%' }">
            <div
              class="grid h-9 w-12 place-items-center rounded-2xl border-2 border-transparent bg-white bg-clip-padding text-2xs dark:bg-gray-800">
              {{ formatRatioPercent(BigInt(state.data.epoch_slot_no ?? 0), BigInt(epochLength), 0) }}
            </div>
          </div>
        </template>
        <template #desc>
          <div class="my-0.5 flex-1 text-2xs leading-4">
            <span
              class="rounded-sx bg-yellow-50 box-decoration-clone p-1 py-0.5 text-slate-700 dark:bg-yellow-500/10 dark:text-gray-300"
              >{{ t('total') }} {{ formatNumber(epochLength) }}</span
            >
          </div>
        </template>
      </MainCard>
    </div>
    <h1 class="mt-10 text-2xl font-medium capitalize">{{ t('epochs') }}</h1>
    <div class="mt-2.5 mb-15 text-s text-slate-600 dark:text-gray-400">{{ t('epochs.desc') }}</div>
    <div class="mb-4 flex min-h-8 justify-between">
      <BackgroundIcon
        aria-hidden="true"
        class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 text-sky-800 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    </div>
    <DataList
      :cols="cols"
      caption="epochs"
      :rows="state.rows ?? []"
      :loading="state.isLoadingRows && state.rows === undefined"
      :unique-key="(row) => String(row.no)"
      :sort-key="state.sorting?.key"
      :sort-dir="state.sorting?.dir"
      :sort-handling="state.sortHandling"
      @sort="changeSort(state, $event)">
      <template #no="{ row }">
        <PageLink :to="{ name: 'epoch', params: { id: row.no } }" class="block">
          <div class="mb-1.5 font-medium text-sky-500 underline dark:text-cyan-400">{{ formatNumber(row.no) }}</div>
          <div class="text-xs font-light">{{ t(`epoch.phase.${getEpochName(row.no)}`) }}</div>
        </PageLink>
      </template>
      <template v-for="field of countFields" :key="field" #[field]="{ row }">
        {{ formatInteger(row[field]) }}
      </template>
      <template v-for="field of amountFields" :key="field" #[field]="{ row }">
        <span :title="formatAda(row[field])">{{ formatAmount(row[field]) }}</span>
      </template>
      <template #holder="{ row }">{{
        row.account_with_amount === null || row.byron_with_amount === null
          ? '–'
          : formatNumber(BigInt(row.account_with_amount) + BigInt(row.byron_with_amount))
      }}</template>
      <template #account_with_reward="{ row }">
        <div
          :class="{
            'font-light italic opacity-50': row.account_with_reward === null || row.no > state.data.epoch_no - 2,
          }">
          {{ row.account_with_reward === null ? t('pending') : formatInteger(row.account_with_reward) }}
        </div>
      </template>
      <template v-for="field of rewardFields" :key="field" #[field]="{ row }">
        <div :class="{ 'font-light italic opacity-50': row[field] === null || row.no > state.data.epoch_no - 2 }">
          <span v-if="row[field] !== null" :title="formatAda(row[field])">{{ formatAmount(row[field]) }}</span>
          <template v-else>{{ t('pending') }}</template>
        </div>
      </template>
      <template #start="{ row }">
        <time class="text-xs leading-5" :datetime="new Date(getEpochStartTime(row.no) * 1000).toISOString()">{{
          formatDateTime(getEpochStartTime(row.no))
        }}</time>
      </template>
      <template #end="{ row }">
        <div :class="{ 'font-light italic opacity-50': row.no >= state.data.epoch_no }">
          <div v-if="row.no >= state.data.epoch_no" class="mb-1">{{ t('pending') }}</div>
          <time class="text-xs leading-5" :datetime="new Date(getEpochEndTime(row.no) * 1000).toISOString()">{{
            formatDateTime(getEpochEndTime(row.no))
          }}</time>
        </div>
      </template>
      <template #market_cap="{ row }">{{
        row.circulating_supply === null
          ? '–'
          : formatCurrency(formatMarketCap(row.circulating_supply, row.exchange_rate), rowsCurrency)
      }}</template>
      <template #exchange_rate="{ row }">{{ formatCurrency(formatPrice(row.exchange_rate), rowsCurrency) }}</template>
      <template #circulating_supply="{ row }">
        <span :title="formatAda(row.circulating_supply)">{{ formatAmount(row.circulating_supply) }}</span>
        <PercentFilled
          v-if="row.circulating_supply !== null"
          :value="BigInt(row.circulating_supply)"
          :max="maxSupply"
          :fraction-digits="2"
          class="mt-1" />
      </template>
      <template #block="{ row }">
        {{ formatInteger(row.block) }}
        <PercentFilled
          v-if="row.block !== null"
          :value="BigInt(row.block) * BigInt(epochLength)"
          :max="
            BigInt(blocksPerEpoch) *
            BigInt(row.no < state.data.epoch_no ? epochLength : (state.data.epoch_slot_no ?? 0))
          "
          inverted
          class="mt-1" />
      </template>
      <template #block_with_tx="{ row }">
        {{ formatInteger(row.block_with_tx) }}
        <PercentFilled
          v-if="row.block_with_tx !== null && row.block !== null"
          :value="BigInt(row.block_with_tx)"
          :max="BigInt(row.block)"
          inverted
          class="mt-1" />
      </template>
      <template #block_size="{ row }">
        {{ row.block_size === null ? '–' : formatBytes(BigInt(row.block_size)) }}
        <PercentFilled
          v-if="row.block_size !== null && row.block !== null"
          :value="BigInt(row.block_size)"
          :max="BigInt(row.block) * 90112n"
          class="mt-1" />
      </template>
    </DataList>
    <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
    <p v-else-if="state.rows?.length === 0" class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">
      {{ t('search.not_found') }}
    </p>
    <DataPagination
      class="mt-12 md:mt-16"
      :page="page"
      :page-count="state.pageCount"
      :total="state.data.epoch_no + 1"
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
import { computed } from 'vue'

import BackgroundIcon from '@/assets/icons/menu_epochs.svg?component'

import { t } from '@/i18n'
import { activeCurrency } from '@/i18n/currency'
import { useNavigation } from '@/router/navigation'
import {
  epochSortKeyMap,
  getEpochEndTime,
  getEpochImage,
  getEpochName,
  getEpochStartTime,
  type EpochData,
  type EpochInteger,
  type EpochRow,
} from '@/utils/epochs'
import {
  formatAda,
  formatBytes,
  formatCurrency,
  formatDateTime,
  formatMarketCap,
  formatNumber,
  formatPrice,
  formatRatioPercent,
  formatToken,
} from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'

import DataList from '@/components/DataList.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import NetworkError from '@/components/NetworkError.vue'
import PercentFilled from '@/components/PercentFilled.vue'

const { state } = defineProps<{ state: PageState<EpochData, EpochRow> }>()
const { page, changeLimit, changeSort } = useNavigation()
const rowsCurrency = computed(() => state.rowsCurrency ?? activeCurrency.value)
const epochLength = import.meta.env.VITE_EPOCH_LENGTH
const blocksPerEpoch = epochLength * import.meta.env.VITE_ACTIVE_SLOTS_COEFF
const maxSupply = BigInt(import.meta.env.VITE_TOTAL_SUPPLY)
const countFields = [
  'pool_with_block',
  'pool_with_stake',
  'delegator_with_stake',
  'pool_register',
  'pool_retire',
  'token',
  'token_policy',
  'token_holder',
  'token_tx',
  'tx',
] as const
const amountFields = ['tx_amount', 'stake', 'tx_out_sum', 'tx_fee'] as const
const rewardFields = ['pool_fee', 'reward_amount'] as const
const cols = (Object.keys(epochSortKeyMap) as (keyof typeof epochSortKeyMap)[]).map((id) => ({
  id,
  name: `table_cols.epochs.${id}` as const,
  sort: true,
}))
const formatInteger = (value: EpochInteger) => formatNumber(value === null ? null : BigInt(value))
const formatAmount = (value: `${number}` | null) => (value === null ? '–' : formatToken(formatMarketCap(value, 1)))
</script>
