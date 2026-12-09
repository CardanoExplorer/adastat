<template>
  <span
    class="inline-grid h-9 w-12 shrink-0 rounded-2xl bg-current bg-conic to-slate-200 to-0% dark:to-gray-600"
    :style="{ '--tw-gradient-from-position': percent + '%' }">
    <span
      class="grid place-items-center rounded-[inherit] border-2 border-transparent bg-white bg-clip-padding text-2xs dark:bg-gray-800">
      {{ formatUnit(formatNumber(percent, fractionDigits), '%') }}
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { formatNumber, formatUnit } from '@/utils/formatter'

const { value, max = 1, fractionDigits = 0 } = defineProps<{ value: number; max?: number; fractionDigits?: number }>()
const percent = computed(() => (max > 0 ? (value * 100) / max : 0))
</script>
