<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <h1 class="text-2xl font-medium wrap-anywhere">{{ state.data.title || t('gov_action') }}</h1>
    <dl class="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-s">
      <div class="w-full">
        <dt class="text-slate-500 dark:text-gray-400">{{ t('gov_action.id') }}</dt>
        <dd class="mt-1 font-alt wrap-anywhere">{{ state.data.bech32 }}</dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('type') }}</dt>
        <dd class="mt-1">{{ t(`gov_action.type.${state.data.type}`) }}</dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('status') }}</dt>
        <dd class="mt-1">{{ t(getGovActionStatus(state.data)) }}</dd>
      </div>
    </dl>

    <VTabs
      class="mt-10"
      :tabs="orderedTabs"
      :tab="tab"
      :loading-tab="loadingTab"
      :label="`${t('gov_action')} ${state.data.bech32}`"
      @reorder="changeTabOrder"
      @select="changeTab($event).catch(console.error)">
      <template v-for="item in votingTabs" :key="item.id" #[item.id]>
        <DataList
          :view="`gov_action.${item.id}`"
          :cols="cols"
          :caption="item.id"
          :rows="rows"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :unique-key="(row) => row.key"
          :sort-key="state.sorting?.key"
          :sort-dir="state.sorting?.dir"
          :sort-handling="state.sortHandling"
          :filter-handling="state.filterHandling"
          @sort="changeSort(state, $event).catch(console.error)"
          @filter="(key, value) => changeFilter(state, key, value)">
          <template #voter="{ row }">
            <div class="w-52 max-w-[30vw] truncate font-sans font-medium" :title="row.name?.trim() || row.bech32">
              {{ row.name?.trim() || row.bech32 }}
            </div>
            <div
              v-if="row.name?.trim()"
              class="mt-1 w-52 max-w-[30vw] truncate text-slate-500 dark:text-gray-400"
              :title="row.bech32">
              <span class="text-xs">{{ row.bech32 }}</span>
            </div>
            <div v-if="row.ticker" class="mt-1 text-slate-500 dark:text-gray-400">
              <span class="text-xs">{{ row.ticker }}</span>
            </div>
          </template>
          <template #role="{ row }">{{
            t(row.role === 'spo' ? 'pool' : row.role === 'drep' ? 'drep' : 'cc_member')
          }}</template>
          <template #vote="{ row }">
            <div class="flex h-lh items-center">
              <span
                :class="[
                  row.vote === 'yes'
                    ? 'text-up-600 dark:text-up-400'
                    : row.vote === 'no'
                      ? 'text-down-600 dark:text-down-400'
                      : 'text-slate-500 dark:text-gray-400',
                  { 'line-through': row.invalidation },
                ]">
                {{ t(row.vote ?? 'not_voted') }}
              </span>
              <VoteDetailsButton :tx-hash="row.tx_hash" :tx-index="row.tx_index" :json="row.json" />
            </div>
            <div
              v-if="row.invalidation"
              class="mt-1 max-w-52 font-sans whitespace-normal text-amber-700 dark:text-orange-300">
              <span class="text-xs">{{ invalidationText(row.invalidation) }}</span>
            </div>
          </template>
          <template #voting_power="{ row }">{{
            BigInt(row.voting_power) >= 0n ? formatAda(row.voting_power) : '–'
          }}</template>
          <template #tx="{ row }">
            <DataListTime
              :time="row.tx_time"
              :to="row.tx_hash ? { name: 'transaction', params: { id: row.tx_hash } } : undefined"
              :copy="row.tx_hash" />
          </template>
          <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
        </DataList>
        <PageError
          v-if="state.rowErrorCode || state.rows?.length === 0"
          :code="state.rowErrorCode"
          scope="inline"
          :empty-text="item.id === 'votes' ? t('poll.no_votes') : undefined" />
      </template>
      <template #recipients>
        <DataList
          view="gov_action.recipients"
          caption="recipients"
          :cols="recipientCols"
          :rows="state.data.withdrawal_recipients ?? []"
          :unique-key="(row) => row.base16">
          <template #recipient="{ row }">
            <div
              class="grid w-48 max-w-[45vw] auto-rows-[1lh] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 font-sans">
              <PageLink :to="{ name: 'account', params: { id: row.bech32 } }" class="row-span-2 min-w-0">
                <TextTruncate :text="row.bech32" class="font-medium text-sky-500 underline dark:text-cyan-400" />
                <div class="mt-1 text-slate-500 *:align-baseline *:text-xs dark:text-gray-400">
                  <TextTruncate :text="row.base16" />
                </div>
              </PageLink>
              <CopyToClipboard :text="row.bech32" class="size-6 p-1 text-blue-500 dark:text-sky-400" />
              <CopyToClipboard :text="row.base16" class="size-6 p-1 text-blue-500 dark:text-sky-400" />
            </div>
          </template>
          <template #amount="{ row }">{{ formatAda(row.amount) }}</template>
        </DataList>
        <PageError v-if="state.data.withdrawal_recipients?.length === 0" scope="inline" />
      </template>
    </VTabs>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import VotersIcon from '@/assets/icons/holders.svg?component'
import VotesIcon from '@/assets/icons/votes.svg?component'
import RecipientsIcon from '@/assets/icons/wallet_out.svg?component'

import { t, type I18nKey } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatAda } from '@/utils/formatter'
import {
  getGovActionStatus,
  govActionTabSortKeyMaps,
  govActionVoterFilters,
  type GovActionItemData,
  type GovActionVoterRow,
  type GovActionVoteRow,
  type govActionTabs,
} from '@/utils/gov-actions'
import type { PageState } from '@/utils/page'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataList from '@/components/DataList.vue'
import DataListMeta from '@/components/DataListMeta.vue'
import DataListTime from '@/components/DataListTime.vue'
import PageError from '@/components/PageError.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import VoteDetailsButton from '@/components/VoteDetailsButton.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

type GovActionPageState =
  | (PageState<GovActionItemData, GovActionVoterRow> & { tab: 'voters' })
  | (PageState<GovActionItemData, GovActionVoteRow> & { tab: 'votes' })
  | (PageState<GovActionItemData, never> & { tab?: 'recipients' })

type GovActionTableRow = Omit<GovActionVoterRow, 'role'> & {
  key: string
  role: GovActionVoteRow['voter_role']
  invalidation: GovActionVoteRow['invalidation']
}

const { state } = defineProps<{ state: GovActionPageState }>()
const { tab, loadingTab, tabOrder, changeTab, changeTabOrder, changeFilter, changeSort } = useNavigation()
const votingTabs = [
  { id: 'voters', name: 'voters', icon: VotersIcon },
  { id: 'votes', name: 'votes', icon: VotesIcon },
] as const
const tabs = [
  ...votingTabs,
  { id: 'recipients', name: 'recipients', icon: RecipientsIcon },
] as const satisfies readonly Tab<(typeof govActionTabs.ids)[number]>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
const recipientCols = [
  { id: 'recipient', name: 'table_cols.gov_action.recipients.recipient' },
  { id: 'amount', name: 'table_cols.gov_action.recipients.amount' },
] satisfies { id: string; name: I18nKey }[]
const filterOptions = {
  role: { '': 'voters.all', spo: 'pool', drep: 'drep' },
  vote: { '': 'votes.all', ...Object.fromEntries(govActionVoterFilters.vote.map((vote) => [vote, vote])) },
} satisfies Record<keyof typeof govActionVoterFilters, Record<string, I18nKey>>
const columnIds = ['voter', 'role', 'vote', 'voting_power', 'tx', 'meta'] as const
const cols = computed(() => {
  const tabId = state.tab === 'votes' ? 'votes' : 'voters'
  return columnIds.map((id) => ({
    id,
    name: `table_cols.gov_action.${tabId}.${id}` as const,
    sort: Object.hasOwn(govActionTabSortKeyMaps[tabId], id),
    filter:
      state.tab === 'voters' && (id === 'role' || id === 'vote')
        ? { key: id, value: state.filters?.[id] ?? '', options: filterOptions[id] }
        : undefined,
  }))
})
const rows = computed<GovActionTableRow[]>(() =>
  state.tab === 'votes'
    ? (state.rows ?? []).map((row) => ({
        ...row,
        key: row.tx_hash + '#' + row.tx_index,
        role: row.voter_role,
        name: (row.voter_role === 'spo' ? row.pool_name : row.given_name) ?? null,
        ticker: row.pool_ticker,
      }))
    : (state.rows ?? []).map((row) => ({ ...row, key: row.role + ':' + row.bech32, invalidation: null }))
)
const invalidationText = (invalidation: NonNullable<GovActionVoteRow['invalidation']>) =>
  t(
    `vote.invalid.${invalidation.reason}`,
    invalidation.reason === 'superseded' ? { vote: t(invalidation.vote.toLowerCase() as GovActionVoteRow['vote']) } : {}
  )
</script>
