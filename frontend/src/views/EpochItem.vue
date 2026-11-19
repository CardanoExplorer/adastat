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
      :label="`${t('epoch')} ${formatNumber(state.data.no)}`"
      @select="changeTab($event).catch(console.error)">
      <template #blocks>
        <h2 class="text-lg font-medium">{{ t('blocks') }}</h2>
      </template>
      <template #transactions>
        <h2 class="text-lg font-medium">{{ t('transactions') }}</h2>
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
import type { EpochItemData, epochTabs } from '@/utils/epochs'
import { formatCurrency, formatNumber, formatPrice } from '@/utils/formatter'
import type { PageState } from '@/utils/page'

import NetworkError from '@/components/NetworkError.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

const { state } = defineProps<{ state: PageState<EpochItemData> }>()
const { tab, tabOrder, changeTab } = useNavigation()
const dataCurrency = computed(() => state.dataCurrency ?? activeCurrency.value)
const tabs = [
  { id: 'blocks', name: 'blocks', icon: MenuBlocksIcon },
  { id: 'transactions', name: 'transactions', icon: MenuTransactionsIcon },
] as const satisfies readonly Tab<(typeof epochTabs.ids)[number]>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
</script>
