<template>
  <div class="flex text-2xs">
    <div
      class="ml-auto flex items-center rounded bg-sky-100 px-1.5 py-0.5 text-slate-950 dark:bg-gray-800 dark:text-gray-300">
      <slot>{{ header && t(header) }}</slot>
    </div>
    <slot name="content" />
  </div>
</template>

<script setup lang="ts">
import { t, type I18nKey } from '@/i18n'

defineProps<{ header?: I18nKey }>()
</script>
