<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 @3xl:grid-cols-4">
      <MainCard
        class="border-b-blue-400 dark:border-b-sky-400/50"
        :icon="PyramidIcon"
        icon-class="text-slate-400 *:last:text-blue-500 dark:text-gray-200 dark:*:last:text-sky-500"
        title="gov_actions.active"
        :value="formatNumber(state.data.active)">
        <template #desc>
          <MainCardDesc title="total" :value="formatNumber(state.data.total)" bg="bg-blue-50 dark:bg-blue-500/10" />
        </template>
      </MainCard>
      <MainCard
        class="border-b-amber-400 dark:border-b-amber-400/50"
        :icon="DoneIcon"
        icon-class="text-amber-400 *:last:text-slate-400 dark:text-yellow-400 dark:*:last:text-gray-200"
        title="gov_actions.ratified"
        :value="formatNumber(state.data.ratified)" />
    </div>

    <PageSwitcher class="mt-10" title="gov_actions" :options="[{ title: 'polls', to: { name: 'polls' } }]" />
    <div class="mt-2.5 mb-15 text-s text-slate-600 dark:text-gray-400">{{ t('gov_actions.desc') }}</div>
    <div class="mb-4 min-h-8">
      <BackgroundIcon
        aria-hidden="true"
        class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 text-sky-800 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    </div>

    <DataList
      view="gov_actions"
      :cols="cols"
      caption="gov_actions"
      :rows="rows"
      :loading="state.isLoadingRows && state.rows === undefined"
      :unique-key="(row) => row.actionId"
      :sort-key="state.sorting?.key"
      :sort-dir="state.sorting?.dir"
      :sort-handling="state.sortHandling"
      :filter-handling="state.filterHandling"
      @sort="changeSort(state, $event)"
      @filter="(key, value) => changeFilter(state, key, value)">
      <template #gov_action="{ row }">
        <PageLink
          :to="{ name: 'gov_action', params: { id: row.tx_hash + row.index.toString(16).padStart(2, '0') } }"
          class="block w-64 max-w-[30vw] font-sans font-medium">
          <TextTruncate
            :text="row.title || row.actionId"
            :tail-length="row.title ? 0 : 6"
            :copy="row.actionId"
            class="text-sky-500 *:underline dark:text-cyan-400" />
        </PageLink>
      </template>
      <template #type="{ row }">
        {{ t(`gov_action.type.${row.type}`) }}
        <div v-if="row.withdrawal_amount" class="mt-1 text-s text-amber-700 dark:text-orange-300">
          <TooltipAmount :value="row.withdrawal_amount" />
        </div>
      </template>
      <template #status="{ row }"><ActionStatus :status="row.status" /></template>
      <template #cc="{ row }">
        <template v-if="row.committee">
          {{ t(row.committee.status) }}
          <PercentFilled
            class="mt-1"
            :value="row.committee.yes"
            :max="row.committee.active"
            :color-class="committeeClasses[row.committee.status]" />
        </template>
        <template v-else>–</template>
      </template>
      <template v-for="voter in voters" :key="voter" #[voter]="{ row }">
        <CircularProgress
          v-if="row.support[voter]"
          :value="row.support[voter].ratio"
          :fraction-digits="row.support[voter].fractionDigits"
          :class="row.support[voter].approved ? 'from-up-500 dark:from-up-400' : 'from-down-500 dark:from-down-400'" />
        <template v-else>–</template>
      </template>
      <template #submission_time="{ row }">
        <DataListTime
          :time="row.submission_time"
          :to="{ name: 'transaction', params: { id: row.tx_hash } }"
          :copy="row.tx_hash" />
      </template>
      <template #expiry_epoch="{ row }">
        <DataListTime :time="row.deadline" variant="last" />
      </template>
    </DataList>
    <PageError v-if="state.rowErrorCode || state.rows?.length === 0" :code="state.rowErrorCode" scope="list" />

    <DataPagination
      class="mt-12 md:mt-16"
      :page="page"
      :page-count="state.pageCount"
      :total="total"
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

import DoneIcon from '@/assets/icons/done.svg?component'
import BackgroundIcon from '@/assets/icons/menu_actions.svg?component'
import PyramidIcon from '@/assets/icons/pyramid.svg?component'

import { t, type I18nKey } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatNumber } from '@/utils/formatter'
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
import { loadMoreRows, type PageState } from '@/utils/page'

import ActionStatus from '@/components/ActionStatus.vue'
import CircularProgress from '@/components/CircularProgress.vue'
import DataList from '@/components/DataList.vue'
import DataListTime from '@/components/DataListTime.vue'
import DataPagination from '@/components/DataPagination.vue'
import MainCard from '@/components/MainCard.vue'
import MainCardDesc from '@/components/MainCardDesc.vue'
import PageError from '@/components/PageError.vue'
import PageSwitcher from '@/components/PageSwitcher.vue'
import PercentFilled from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'

const { state } = defineProps<{ state: PageState<GovActionData, GovActionRow> }>()
const { page, changeFilter, changeLimit, changeSort } = useNavigation()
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
    actionId: row.tx_hash + '#' + row.index,
    status: getGovActionStatus(row),
    committee: getCommitteeVote(row),
    support: { drep: getStakeVote(row, 'drep'), pool: getStakeVote(row, 'pool') },
    deadline: getVotingDeadline(row),
  }))
)
const committeeClasses = {
  confirmed: 'text-up-500 dark:text-up-400',
  rejected: 'text-down-500 dark:text-down-400',
  pending: 'text-sky-500 dark:text-cyan-400',
}
</script>
