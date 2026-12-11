<template>
  <span>
    {{ amount.beforeFraction }}<small v-if="amount.fraction" class="font-light">{{ amount.fraction }}</small
    >{{ amount.suffix }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { formatAssetAmountParts } from '@/utils/formatter'

const {
  value,
  fractionDigits = 6,
  symbol,
  sign,
} = defineProps<{
  value: string | bigint | null
  fractionDigits?: number
  symbol?: string
  sign?: boolean
}>()
const amount = computed(() => formatAssetAmountParts(value, fractionDigits, symbol, sign))
</script>
