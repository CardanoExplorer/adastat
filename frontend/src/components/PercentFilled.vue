<template>
  <div
    class="relative grid h-5 w-16 place-items-center bg-linear-to-b from-current/50 mask-ocean font-alt text-2xs font-light"
    :class="colorClass ?? getRatioColor(inverted ? 1 - fill.ratio : fill.ratio)"
    style="--wave-width: 1rem">
    <div class="text-black dark:text-white">{{ fill.label }}</div>
    <div class="absolute bottom-0 left-0 h-0.5 rounded bg-current" :style="{ width: fill.ratio * 100 + '%' }" />
  </div>
</template>

<script lang="ts">
const colors = [
  'text-sky-500 dark:text-cyan-400',
  'text-green-500 dark:text-green-400',
  'text-yellow-500 dark:text-yellow-400',
  'text-amber-500 dark:text-orange-400',
  'text-red-500 dark:text-red-400',
]
export const getRatioColor = (ratio: number) => {
  const factor = Math.round(ratio * 10)
  return colors[factor < 2 ? 0 : factor < 8 ? 1 : factor < 9 ? 2 : factor < 10 ? 3 : 4]
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

import { formatNumber, formatRatioPercent, formatUnit } from '@/utils/formatter'

const props = defineProps<
  { fractionDigits?: number; inverted?: boolean; colorClass?: string } & (
    { ratio: number; value?: never; max?: never } | { ratio?: never; value: bigint; max: bigint }
  )
>()
const fill = computed(() => {
  const digits = props.fractionDigits ?? 0
  if (props.ratio !== undefined) {
    const ratio = Math.min(1, Math.max(0, props.ratio))
    return { ratio, label: formatUnit(formatNumber(ratio * 100, digits), '%') }
  }
  const total = props.max > 0n ? props.max : 0n
  const amount = props.value < 0n ? 0n : props.value > total ? total : props.value
  return {
    ratio: total > 0n ? Number((amount * 10_000n) / total) / 10_000 : 0,
    label: formatRatioPercent(amount, total, digits),
  }
})
</script>
