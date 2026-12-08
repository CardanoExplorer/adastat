<template>
  <time :datetime="new Date(time * 1000).toISOString()" class="block">
    <I18nT v-if="relativeTime" keypath="time.ago" class="mb-1 block text-slate-500 dark:text-gray-400">
      <template #time>
        <span class="text-indigo-700 dark:text-indigo-400">{{ relativeTime }}</span>
      </template>
    </I18nT>
    <span class="block text-xs leading-5 font-normal text-amber-700 dark:text-orange-300">{{
      formatDateTime(time)
    }}</span>
  </time>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { formatDateTime, formatTimeAgo } from '@/utils/formatter'
import { lastSyncTime } from '@/utils/sync'

import I18nT from '@/components/I18nT.vue'

const { time } = defineProps<{ time: number }>()
const relativeTime = computed(() =>
  lastSyncTime.value !== undefined ? formatTimeAgo(Math.floor(lastSyncTime.value / 1000) - time) : undefined
)
</script>
