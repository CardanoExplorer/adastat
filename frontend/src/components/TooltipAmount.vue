<template>
  <VTooltip
    v-if="value !== null"
    as="button"
    :text="tooltip.text"
    :copy="copy"
    :aria-description="copy ? undefined : tooltip.text"
    class="underline decoration-current/20 decoration-dotted underline-offset-4 dark:decoration-current/30">
    {{ formatShortAmount(value, fractionDigits, currency) }}
    <template #content>
      {{ tooltip.beforeFraction }}<small v-if="tooltip.fraction" class="font-light">{{ tooltip.fraction }}</small
      >{{ tooltip.suffix }}
    </template>
  </VTooltip>
  <template v-else>{{ amount.text }}</template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { Currency } from '@/i18n/currency'
import { formatAmountParts, formatFiatTooltipParts, formatShortAmount } from '@/utils/formatter'

import VTooltip from '@/components/VTooltip.vue'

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
const tooltip = computed(() =>
  currency && value !== null ? formatFiatTooltipParts(value, fractionDigits, currency) : amount.value
)
const copy = computed(() => {
  if (value !== null && BigInt(value) !== 0n) {
    return currency ? tooltip.value.decimal : value.toString()
  }
  return undefined
})
</script>
