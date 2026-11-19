<template>
  <div
    class="relative grid h-5 w-16 place-items-center bg-linear-to-b from-current/50 mask-ocean font-alt text-2xs font-light"
    :class="colors[colorIndex]"
    style="--wave-width: 1rem">
    <div class="text-black dark:text-white">{{ formatRatioPercent(amount, total, fractionDigits) }}</div>
    <div class="absolute bottom-0 left-0 h-0.5 rounded bg-current" :style="{ width: ratio * 100 + '%' }" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { formatRatioPercent } from '@/utils/formatter'

const {
  value,
  max,
  fractionDigits = 0,
  inverted = false,
} = defineProps<{
  value: bigint
  max: bigint
  fractionDigits?: number
  inverted?: boolean
}>()
const total = computed(() => (max > 0n ? max : 0n))
const amount = computed(() => (value < 0n ? 0n : value > total.value ? total.value : value))
// Only this bounded display ratio becomes a number; source amounts remain exact.
const ratio = computed(() => (total.value > 0n ? Number((amount.value * 10_000n) / total.value) / 10_000 : 0))
const colors = [
  'text-sky-500 dark:text-cyan-400',
  'text-green-500 dark:text-green-400',
  'text-yellow-500 dark:text-yellow-400',
  'text-amber-500 dark:text-orange-400',
  'text-red-500 dark:text-red-400',
]
const colorIndex = computed(() => {
  const factor = Math.round((inverted ? 1 - ratio.value : ratio.value) * 10)
  return factor < 2 ? 0 : factor < 8 ? 1 : factor < 9 ? 2 : factor < 10 ? 3 : 4
})
</script>
