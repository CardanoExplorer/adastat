<template>
  <button
    type="button"
    aria-keyshortcuts="ArrowLeft ArrowRight"
    :title="t('tabs.reorder.hint')"
    class="absolute -top-1 left-1/2 z-1 -ml-3.5 h-2 w-7 cursor-grab touch-none rounded-md border-2 border-sky-50 bg-sky-100 px-1.5 text-blue-400 opacity-0 select-none group-hover/drag:opacity-100 before:absolute before:inset-0 before:top-1/2 before:-mt-3.5 before:h-7 hover:-top-2.5 hover:h-5 hover:*:block focus-visible:-top-2.5 focus-visible:h-5 focus-visible:opacity-100 focus-visible:*:block data-expanded:-top-2.5 data-expanded:h-5 data-expanded:opacity-100 data-expanded:*:block dark:border-gray-900 dark:bg-gray-800 dark:text-slate-300"
    :class="{ 'pointer-coarse:opacity-100': active }">
    <svg aria-hidden="true" viewBox="0 0 10 6" fill="currentColor" class="hidden w-full">
      <circle cx="1" cy="1" r="1" />
      <circle cx="5" cy="1" r="1" />
      <circle cx="9" cy="1" r="1" />
      <circle cx="1" cy="5" r="1" />
      <circle cx="5" cy="5" r="1" />
      <circle cx="9" cy="5" r="1" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { t } from '@/i18n'

defineProps<{ active?: boolean }>()
</script>
