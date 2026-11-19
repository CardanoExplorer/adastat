<template>
  <h1 class="text-2xl font-medium">
    {{ t('epoch') }}
    <span class="text-sky-500 dark:text-sky-400">{{ formatNumber(epoch) }}</span>
  </h1>
  <VTabs class="mt-10" :tabs="tabs" :tab="tab" :label="`${t('epoch')} ${formatNumber(epoch)}`" @select="tab = $event">
    <template #blocks>
      <h2 class="text-lg font-medium">{{ t('blocks') }}</h2>
    </template>
    <template #transactions>
      <h2 class="text-lg font-medium">{{ t('transactions') }}</h2>
    </template>
  </VTabs>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import MenuBlocksIcon from '@/assets/icons/menu_blocks.svg?component'
import MenuTransactionsIcon from '@/assets/icons/menu_transactions.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatNumber } from '@/utils/formatter'

import VTabs, { type Tab } from '@/components/VTabs.vue'

const { route } = useNavigation()
const epoch = BigInt(route.value.params.id as string)
const tabs = [
  { id: 'blocks', name: 'blocks', icon: MenuBlocksIcon },
  { id: 'transactions', name: 'transactions', icon: MenuTransactionsIcon },
] as const satisfies readonly Tab[]
const tab = ref<(typeof tabs)[number]['id']>('blocks')
</script>
