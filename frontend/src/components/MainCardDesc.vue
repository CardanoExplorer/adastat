<template>
  <div class="my-0.5 flex-1 text-2xs leading-4">
    <span class="rounded-sx box-decoration-clone px-1 py-0.5 text-slate-700 dark:text-gray-300" :class="bg">
      {{ t(title) }} {{ value }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { t, type I18nKey } from '@/i18n'

defineProps<{ title: I18nKey; value?: string; bg?: string }>()
</script>
