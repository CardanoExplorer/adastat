<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 @3xl:grid-cols-4">
      <MainCard
        class="border-b-blue-400 dark:border-b-sky-400/50"
        :icon="PyramidIcon"
        icon-class="text-slate-400 *:last:text-blue-500 dark:text-gray-200 dark:*:last:text-sky-500"
        title="gov_actions.active"
        :value="formatNumber(state.data.active)">
        <template #desc>
          <div class="rounded-full bg-blue-50 px-2 py-1 text-xs dark:bg-blue-500/10">
            <span class="text-slate-500 dark:text-gray-400">{{ t('total') }}:</span>
            {{ formatNumber(state.data.total) }}
          </div>
        </template>
      </MainCard>
      <MainCard
        class="border-b-amber-400 dark:border-b-amber-400/50"
        :icon="DoneIcon"
        icon-class="text-amber-400 *:last:text-slate-400 dark:text-yellow-400 dark:*:last:text-gray-200"
        title="gov_actions.ratified"
        :value="formatNumber(state.data.ratified)" />
    </div>

    <h1 class="mt-10 text-2xl font-medium capitalize">{{ t('gov_actions') }}</h1>
    <div class="mt-2.5 mb-15 text-s text-slate-600 dark:text-gray-400">{{ t('gov_actions.desc') }}</div>
    <div class="mb-4 min-h-8">
      <BackgroundIcon
        aria-hidden="true"
        class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 text-sky-800 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    </div>

    <DataList
      :cols="cols"
      caption="gov_actions"
      :rows="rows"
      :unique-key="(row) => row.tx_hash + '#' + row.index"
      :sort-key="state.sorting?.key"
      :sort-dir="state.sorting?.dir"
      :sort-handling="state.sortHandling"
      :filter-handling="state.filterHandling"
      @sort="changeSort(state, $event)"
      @filter="(key, value) => changeFilter(state, key, value)">
      <template #gov_action="{ row }">
        <div
          class="w-64 max-w-[30vw] truncate font-sans font-medium"
          :title="row.title ?? row.tx_hash + '#' + row.index">
          {{ row.title || row.tx_hash + '#' + row.index }}
        </div>
      </template>
      <template #type="{ row }">
        {{ t(`gov_action.type.${row.type}`) }}
        <div v-if="row.withdrawal_amount" class="mt-1 text-s text-amber-700 dark:text-orange-300">
          {{ formatAda(row.withdrawal_amount) }}
        </div>
      </template>
      <template #status="{ row }">
        <span
          class="rounded-sm px-2 py-0.5 text-2xs text-slate-800 dark:text-gray-900"
          :class="statusClasses[row.status]"
          >{{ t(row.status) }}</span
        >
      </template>
      <template #cc="{ row }">
        <template v-if="row.committee">
          {{ t(row.committee.status) }}
          <div class="mt-1 w-16 text-center text-2xs" :class="committeeClasses[row.committee.status]">
            {{ row.committee.percent }}
            <div class="mt-0.5 h-0.5 bg-slate-200 dark:bg-gray-600" aria-hidden="true">
              <div class="h-full bg-current" :style="{ width: row.committee.progress + '%' }" />
            </div>
          </div>
        </template>
        <template v-else>–</template>
      </template>
      <template v-for="voter in voters" :key="voter" #[voter]="{ row }">
        <div
          v-if="row.support[voter]"
          class="w-12 rounded-2xl bg-conic to-slate-200 to-0% dark:to-gray-600"
          :class="
            row.support[voter].approved ? 'from-green-500 dark:from-green-400' : 'from-pink-500 dark:from-pink-400'
          "
          :style="{ '--tw-gradient-from-position': row.support[voter].progress + '%' }">
          <div
            class="grid h-9 place-items-center rounded-2xl border-2 border-transparent bg-white bg-clip-padding text-2xs dark:bg-gray-800">
            {{ row.support[voter].percent }}
          </div>
        </div>
        <template v-else>–</template>
      </template>
      <template #submission_time="{ row }">
        <time v-if="row.submission_time != null" :datetime="new Date(row.submission_time * 1000).toISOString()">{{
          formatDateTime(row.submission_time, language)
        }}</time>
        <template v-else>–</template>
      </template>
      <template #expiry_epoch="{ row }">
        <time
          class="text-amber-700 dark:text-orange-300"
          :datetime="new Date(row.deadline.time * 1000).toISOString()"
          >{{ formatDateTime(row.deadline.time, language) }}</time
        >
        <div class="mt-1 text-xs">{{ t('epoch') }} {{ formatNumber(row.deadline.epoch) }}</div>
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
      :total="total"
      :limit="state.limit"
      :has-more="state.cursor?.next"
      :is-loading-more="state.isLoadingMore"
      :is-loading-rows="state.isLoadingRows"
      :is-loading-limit="state.isLoadingRows && !state.sortHandling && !state.filterHandling"
      @limit="changeLimit(state, $event)"
      @more="loadMoreRows(state)" />
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import DoneIcon from '@/assets/icons/done.svg?component'
import BackgroundIcon from '@/assets/icons/menu_actions.svg?component'
import PyramidIcon from '@/assets/icons/pyramid.svg?component'

import { t, type I18nKey } from '@/i18n'
import { useNavigation } from '@/router/useNavigation'
import { formatAda, formatDateTime, formatNumber } from '@/utils/formatter'
import {
  getCommitteeVote,
  getGovActionStatus,
  getStakeVote,
  getVotingDeadline,
  govActionSortKeyMap,
  govActionTypes,
  type GovActionData,
  type GovActionRow,
  type GovActionType,
} from '@/utils/gov-actions'
import { loadMoreRows, numberedPage, type PageState } from '@/utils/page'

import DataList from '@/components/DataList.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import NetworkError from '@/components/NetworkError.vue'

const { state } = defineProps<{ state: PageState<GovActionData, GovActionRow> }>()
const { route, changeFilter, changeLimit, changeSort } = useNavigation()
const language = computed(() => String(route.value.params.lang || 'en'))
const page = computed(() => numberedPage(route.value.query.page) ?? 1)
const total = computed(() => {
  const type = state.filters?.rows as GovActionType | undefined
  return type ? (state.data?.type_totals[type] ?? 0) : (state.data?.total ?? 0)
})
const filterOptions: Record<string, I18nKey> = {
  '': 'gov_actions.all',
  ...Object.fromEntries(govActionTypes.map((type) => [type, `gov_action.type.${type}` as const])),
}
const columnIds = ['gov_action', 'type', 'status', 'cc', 'drep', 'pool', 'submission_time', 'expiry_epoch'] as const
const cols = computed(() =>
  columnIds.map((id) => ({
    id,
    name: `table_cols.gov_actions.${id}` as const,
    sort: Object.hasOwn(govActionSortKeyMap, id),
    filter: id === 'type' ? { key: 'rows', value: state.filters?.rows ?? '', options: filterOptions } : undefined,
  }))
)
const voters = ['drep', 'pool'] as const
const rows = computed(() =>
  (state.rows ?? []).map((row) => ({
    ...row,
    status: getGovActionStatus(row),
    committee: getCommitteeVote(row),
    support: { drep: getStakeVote(row, 'drep'), pool: getStakeVote(row, 'pool') },
    deadline: getVotingDeadline(row),
  }))
)
const statusClasses = {
  ratified: 'bg-teal-300 dark:bg-teal-400',
  enacted: 'bg-green-300 dark:bg-green-400',
  expired: 'bg-yellow-300 dark:bg-yellow-400',
  failed: 'bg-pink-300 dark:bg-pink-400',
  closed: 'bg-violet-300 dark:bg-violet-400',
  completed: 'bg-indigo-300 dark:bg-indigo-400',
  active: 'bg-sky-300 dark:bg-sky-400',
  invalidated: 'bg-orange-200 dark:bg-orange-300',
}
const committeeClasses = {
  confirmed: 'text-green-600 dark:text-green-400',
  rejected: 'text-pink-600 dark:text-pink-400',
  pending: 'text-sky-600 dark:text-cyan-400',
}
</script>
