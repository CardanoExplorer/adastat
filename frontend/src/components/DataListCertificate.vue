<template>
  <div class="flex w-max gap-2.5">
    <component
      :is="type === 'registration' ? LockedIcon : UnlockedIcon"
      v-if="detailsOnly"
      aria-hidden="true"
      class="size-10 shrink-0 stroke-[0.5] p-0.5"
      :class="type === 'registration' ? 'text-up-600 dark:text-up-400' : 'text-down-600 dark:text-down-400'" />
    <div class="text-sm leading-5">
      <div>{{ t(detailsOnly ? amountLabel : type) }}</div>
      <div
        v-if="type !== 'update'"
        class="flex items-baseline gap-1.5 whitespace-nowrap"
        :class="{ 'mt-1': detailsOnly }">
        <span v-if="!detailsOnly" class="text-xs opacity-70">{{ t(amountLabel) }}</span>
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
import UnlockedIcon from '@/assets/icons/unlocked.svg?component'

import { t } from '@/i18n'

import TooltipAmount from '@/components/TooltipAmount.vue'

const {
  type,
  amount = null,
  detailsOnly,
} = defineProps<{
  type: 'registration' | 'deregistration' | 'update'
  amount?: string | null
  detailsOnly?: boolean
}>()
const amountLabel = computed(() => (type === 'registration' ? 'deposit' : 'refund'))
const displayAmount = computed(() => (type === 'deregistration' && amount?.startsWith('-') ? amount.slice(1) : amount))
</script>
