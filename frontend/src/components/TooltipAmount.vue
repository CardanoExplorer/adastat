<template>
  <template v-if="supportsPopover && value !== null && BigInt(value) !== 0n">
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
      :text="tooltip.text"
      :copy="currency ? tooltip.decimal : value.toString()"
      open-on-click
      @toggle="expanded = $event">
      {{ tooltip.beforeFraction }}<small v-if="tooltip.fraction" class="font-light">{{ tooltip.fraction }}</small
      >{{ tooltip.suffix }}
    </VTooltip>
  </template>
  <template v-else>{{ amount.text }}</template>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'

import type { Currency } from '@/i18n/currency'
import { formatAmountParts, formatFiatTooltipParts, formatShortAmount } from '@/utils/formatter'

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
const tooltip = computed(() =>
  currency && value !== null ? formatFiatTooltipParts(value, fractionDigits, currency) : amount.value
)
const trigger = useTemplateRef('trigger')
const expanded = ref(false)
</script>
