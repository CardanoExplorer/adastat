<template>
  <template v-if="supportsPopover && copy && copy !== '0'">
    <button
      ref="trigger"
      type="button"
      aria-haspopup="dialog"
      :aria-expanded="expanded"
      class="underline decoration-current/20 decoration-dotted underline-offset-4 dark:decoration-current/30">
      {{ formatShortAmount(value, fractionDigits, currency) }}
    </button>
    <VTooltip
      v-if="trigger"
      :target="trigger"
      :text="amount.text"
      :copy="copy"
      open-on-click
      @toggle="expanded = $event">
      {{ amount.beforeFraction }}<small v-if="amount.fraction" class="font-light">{{ amount.fraction }}</small
      >{{ amount.suffix }}
    </VTooltip>
  </template>
  <template v-else>{{ amount.text }}</template>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'

import type { Currency } from '@/i18n/currency'
import { formatAmountParts, formatShortAmount } from '@/utils/formatter'

import VTooltip, { supportsPopover } from '@/components/VTooltip.vue'

const {
  value,
  fractionDigits = 6,
  currency,
} = defineProps<{
  // The displayed amount is this integer divided by 10^fractionDigits.
  value: string | bigint | null
  fractionDigits?: number
  currency?: Currency
}>()
const amount = computed(() => formatAmountParts(value, fractionDigits, currency))
const copy = computed(() => (currency ? amount.value.decimal : value?.toString()))
const trigger = useTemplateRef('trigger')
const expanded = ref(false)
</script>
