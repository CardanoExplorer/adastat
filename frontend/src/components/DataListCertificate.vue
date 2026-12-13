<template>
  <div class="w-max text-sm leading-5">
    <div>{{ t(type) }}</div>
    <div v-if="type !== 'update'" class="flex items-baseline gap-1.5 whitespace-nowrap">
      <span class="text-xs opacity-70">{{ t(type === 'registration' ? 'deposit' : 'refund') }}</span>
      <div class="font-alt text-lime-700 dark:text-lime-400">
        <TooltipAmount :value="displayAmount" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'

import TooltipAmount from '@/components/TooltipAmount.vue'

const { type, amount = null } = defineProps<{
  type: 'registration' | 'deregistration' | 'update'
  amount?: string | null
}>()
const displayAmount = computed(() => (type === 'deregistration' && amount?.startsWith('-') ? amount.slice(1) : amount))
</script>
