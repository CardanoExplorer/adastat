<template>
  <NetworkError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="state.data">
    <h1 class="text-2xl font-medium">{{ t('account.stake') }}</h1>
    <p v-if="state.data.adahandle" class="mt-2 text-lg font-medium wrap-anywhere">{{ state.data.adahandle }}</p>
    <p class="mt-3 font-alt text-s wrap-anywhere text-slate-500 dark:text-gray-400">{{ state.data.bech32 }}</p>
    <dl class="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-s">
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('stake.live') }}</dt>
        <dd class="mt-1 font-medium">{{ formatAda(state.data.balance) }}</dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-gray-400">{{ t('rewards.unspent') }}</dt>
        <dd class="mt-1">{{ formatAda(state.data.reward_balance) }}</dd>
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
      :label="`${t('account.stake')} ${state.data.bech32}`"
      @select="changeTab($event).catch(console.error)">
      <template #activity>
        <AccountActivityFeed :rows="state.rows ?? []" />
        <NetworkError v-if="state.rowErrorCode" :code="state.rowErrorCode" inline />
        <p v-else-if="state.rows?.length === 0" class="px-2 py-8 text-sm text-slate-500 sm:px-4 dark:text-gray-400">
          {{ t('account.no_activity') }}
        </p>
        <DataPagination
          class="mt-3 md:mt-9"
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
import ActivityIcon from '@/assets/icons/activity.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import type { AccountActivityRow, AccountData } from '@/utils/accounts'
import { formatAda, formatNumber } from '@/utils/formatter'
import { loadMoreRows, type PageState } from '@/utils/page'

import AccountActivityFeed from '@/components/AccountActivityFeed.vue'
import DataPagination from '@/components/DataPagination.vue'
import NetworkError from '@/components/NetworkError.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

defineProps<{ state: PageState<AccountData, AccountActivityRow> }>()
const { tab, loadingTab, changeTab } = useNavigation()
const tabs = [{ id: 'activity', name: 'activity', icon: ActivityIcon }] as const satisfies readonly Tab[]
</script>
