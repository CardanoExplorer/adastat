<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import DoneIcon from '@/assets/icons/done.svg?component'

import { t } from '@/i18n'
import { lastSyncTime } from '@/utils/sync'

const syncTimer = ref<number>()
watch(
  lastSyncTime,
  (timestamp, _previous, onCleanup) => {
    if (timestamp !== undefined) {
      const update = () => {
        syncTimer.value = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
      }
      update()
      const timer = window.setInterval(update, 1000)
      onCleanup(() => window.clearInterval(timer))
    }
  },
  { immediate: true }
)
const synced = computed(() => {
  const seconds = syncTimer.value
  // Preserve translated word order while coloring only the elapsed time.
  const [before, after] = seconds !== undefined && seconds > 0 ? t('time.ago').split('{time}') : []
  return { before, time: seconds === undefined ? '—' : t('n.synced', seconds), after }
})
const syncHue = computed(() => {
  const seconds = syncTimer.value ?? 0
  if (seconds < 46) {
    return 0
  }
  if (seconds < 60) {
    return 225 - seconds * 5
  }
  if (seconds < 106) {
    return -75
  }
  if (seconds < 120) {
    return 450 - seconds * 5
  }
  return -150
})
</script>

<template>
  <div class="flex gap-2">
    <DoneIcon class="hidden size-4 sm:block" />
    <div class="mt-0.5 text-right text-2xs tabular-nums">
      <span class="sm:sr-only md:not-sr-only">{{ t('synced') + ' ' }}</span
      ><span class="whitespace-nowrap"
        >{{ synced.before
        }}<b
          class="font-medium"
          :class="{
            'text-shadow-stroke text-shadow-white dark:text-shadow-none': syncTimer !== undefined,
            'text-cyan-600 dark:text-cyan-500': syncTimer === 0,
            'text-green-600 hue-rotate-(--rotate) dark:text-green-500': syncTimer !== undefined && syncTimer > 0,
          }"
          :style="{ '--rotate': `${syncHue}deg` }"
          >{{ synced.time }}</b
        >{{ synced.after }}</span
      >
    </div>
  </div>
</template>
