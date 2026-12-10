<template>
  <div v-if="date">
    <I18nT v-if="relativeTime" :keypath="relativeTime.keypath" class="mb-1 block text-slate-500 dark:text-gray-400">
      <template #time>
        <span :class="relativeTime.color">{{ relativeTime.text }}</span>
      </template>
    </I18nT>
    <div class="text-xs leading-5">
      <PageLink v-if="to !== undefined" :to="to" class="font-medium text-sky-500 underline dark:text-cyan-400">
        <time ref="linkedDate" :datetime="date.iso">{{ date.text }}</time>
        <VTooltip v-if="copy && linkedDate" :target="linkedDate" :text="copy" :copy="copy" />
      </PageLink>
      <time v-else :datetime="date.iso" :class="{ 'font-normal text-amber-700 dark:text-orange-300': !variant }">{{
        date.text
      }}</time>
    </div>
  </div>
  <template v-else>–</template>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import type { PageLocation } from '@/router/navigation'
import { formatDateTime, formatDuration } from '@/utils/formatter'
import { lastSyncTime } from '@/utils/sync'

import I18nT from '@/components/I18nT.vue'
import VTooltip from '@/components/VTooltip.vue'

const { time, to, copy, variant } = defineProps<{
  time?: number | null
  to?: PageLocation
  copy?: string | null
  variant?: 'first' | 'last'
}>()
const linkedDate = useTemplateRef('linkedDate')
const date = computed(() =>
  time != null ? { iso: new Date(time * 1000).toISOString(), text: formatDateTime(time) } : undefined
)
const relativeTime = computed(() => {
  if (time != null && lastSyncTime.value !== undefined) {
    const seconds = time - Math.floor(lastSyncTime.value / 1000)
    const isFuture = seconds > 0
    return {
      keypath: isFuture ? 'time.left' : 'time.ago',
      text: formatDuration(Math.abs(seconds)),
      color: isFuture
        ? 'text-emerald-600 dark:text-teal-400'
        : variant === 'last'
          ? 'text-amber-700 dark:text-orange-300'
          : 'text-indigo-700 dark:text-indigo-400',
    } as const
  }
  return undefined
})
</script>
