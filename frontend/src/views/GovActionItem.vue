<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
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
      <template #voters>
        <DataList
          :cols="cols"
          caption="voters"
          :rows="state.rows ?? []"
          :loading="state.isLoadingRows && state.rows === undefined && state.loadingTab === undefined"
          :unique-key="(row) => row.role + ':' + row.bech32"
          :filter-handling="state.filterHandling"
          @filter="(key, value) => changeFilter(state, key, value)">
          <template #voter="{ row }">
            <div class="w-52 max-w-[30vw] truncate font-sans font-medium" :title="row.name?.trim() || row.bech32">
              {{ row.name?.trim() || row.bech32 }}
            </div>
            <div
              v-if="row.name?.trim()"
              class="mt-1 w-52 max-w-[30vw] truncate text-xs text-slate-500 dark:text-gray-400"
              :title="row.bech32">
              {{ row.bech32 }}
            </div>
            <div v-if="row.ticker" class="mt-1 text-xs text-slate-500 dark:text-gray-400">{{ row.ticker }}</div>
          </template>
          <template #role="{ row }">{{ t(row.role === 'spo' ? 'pool' : 'drep') }}</template>
          <template #vote="{ row }">
            <span
              :class="
                row.vote === 'yes'
                  ? 'text-up-600 dark:text-up-400'
                  : row.vote === 'no'
                    ? 'text-down-600 dark:text-down-400'
                    : 'text-slate-500 dark:text-gray-400'
              ">
              {{ t(row.vote ?? 'not_voted') }}
            </span>
          </template>
          <template #voting_power="{ row }">{{
            BigInt(row.voting_power) >= 0n ? formatAda(row.voting_power) : '–'
          }}</template>
          <template #tx="{ row }">
            <time
              v-if="row.tx_time !== null"
              :datetime="new Date(row.tx_time * 1000).toISOString()"
              :title="row.tx_hash ?? undefined"
              class="text-xs leading-5"
              >{{ formatDateTime(row.tx_time) }}</time
            >
            <template v-else>–</template>
          </template>
          <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
        </DataList>
        <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
        <p v-else-if="state.rows?.length === 0" class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">
          {{ t('search.not_found') }}
        </p>
      </template>
    </VTabs>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import VotersIcon from '@/assets/icons/holders.svg?component'

import { t, type I18nKey } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatAda, formatDateTime } from '@/utils/formatter'
import {
  getGovActionStatus,
  govActionVoterFilters,
  type GovActionItemData,
  type GovActionVoterRow,
  type govActionTabs,
} from '@/utils/gov-actions'
import type { PageState } from '@/utils/page'

import DataList from '@/components/DataList.vue'
import DataListMeta from '@/components/DataListMeta.vue'
import NetworkError from '@/components/NetworkError.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

const { state } = defineProps<{ state: PageState<GovActionItemData, GovActionVoterRow> }>()
const { tab, loadingTab, tabOrder, changeTab, changeTabOrder, changeFilter } = useNavigation()
const tabs = [{ id: 'voters', name: 'voters', icon: VotersIcon }] as const satisfies readonly Tab<
  (typeof govActionTabs.ids)[number]
>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
const filterOptions = {
  role: { '': 'voters.all', spo: 'pool', drep: 'drep' },
  vote: { '': 'votes.all', ...Object.fromEntries(govActionVoterFilters.vote.map((vote) => [vote, vote])) },
} satisfies Record<keyof typeof govActionVoterFilters, Record<string, I18nKey>>
const columnIds = ['voter', 'role', 'vote', 'voting_power', 'tx', 'meta'] as const
const cols = computed(() =>
  columnIds.map((id) => ({
    id,
    name: `table_cols.gov_action.voters.${id}` as const,
    filter:
      id === 'role' || id === 'vote'
        ? { key: id, value: state.filters?.[id] ?? '', options: filterOptions[id] }
        : undefined,
  }))
)
</script>
