<template>
  <div class="flex w-max gap-2">
    <component
      :is="icons[type].icon"
      v-if="!hideIcon"
      aria-hidden="true"
      class="size-10 shrink-0 stroke-[0.5] p-0.5"
      :class="icons[type].color" />
    <div class="text-sm leading-5">
      <div>{{ t(type) }}</div>
      <div v-if="type !== 'update'" class="flex items-baseline gap-1.5 whitespace-nowrap">
        <span class="text-xs opacity-70">{{ t(type === 'registration' ? 'deposit' : 'refund') }}</span>
        <div class="font-alt text-lime-700 dark:text-lime-400">
          <TooltipAmount :value="displayAmount" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import LockedIcon from '@/assets/icons/locked.svg?component'
import SettingsIcon from '@/assets/icons/settings.svg?component'
import UnlockedIcon from '@/assets/icons/unlocked.svg?component'

import { t } from '@/i18n'

import TooltipAmount from '@/components/TooltipAmount.vue'

const icons = {
  registration: { icon: LockedIcon, color: 'text-up-600 dark:text-up-400' },
  deregistration: { icon: UnlockedIcon, color: 'text-down-600 dark:text-down-400' },
  update: { icon: SettingsIcon, color: 'text-yellow-600 dark:text-yellow-400' },
}
const { type, amount = null } = defineProps<{
  type: 'registration' | 'deregistration' | 'update'
  amount?: string | null
  hideIcon?: boolean
}>()
const displayAmount = computed(() => (type === 'deregistration' && amount?.startsWith('-') ? amount.slice(1) : amount))
</script>
