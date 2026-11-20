<template>
  <span :title="text" class="inline-flex max-w-full min-w-0 align-top whitespace-nowrap">
    <span class="truncate">{{ hasTail ? text.slice(0, -tailLength) : text }}</span>
    <span v-if="hasTail" class="shrink-0">{{ text.slice(-tailLength) }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const { text, tailLength = 6 } = defineProps<{ text: string; tailLength?: number }>()
const hasTail = computed(() => tailLength > 0 && text.length > tailLength)
</script>
