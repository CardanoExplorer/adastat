<template>
  <template v-if="supportsPopover && value !== null && value !== '0'">
    <button
      ref="trigger"
      type="button"
      aria-haspopup="dialog"
      :aria-expanded="expanded"
      class="underline decoration-current/20 decoration-dotted underline-offset-4 dark:decoration-current/30">
      {{ formatAda(value, true) }}
    </button>
    <VTooltip
      v-if="trigger"
      :target="trigger"
      :text="amount.text"
      :copy="value"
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

import { formatAda, formatAdaParts } from '@/utils/formatter'

import VTooltip, { supportsPopover } from '@/components/VTooltip.vue'

const { value } = defineProps<{ value: string | null }>()
const amount = computed(() => formatAdaParts(value))
const trigger = useTemplateRef('trigger')
const expanded = ref(false)
</script>
