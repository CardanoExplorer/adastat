<template>
  <div role="alert" :class="inline ? 'mt-4 text-sm' : 'py-10'">
    <component :is="inline ? 'p' : 'h1'" :class="inline ? 'font-medium' : 'text-2xl font-medium'">
      {{ code === 404 ? t('search.not_found') : t('failed') }}
    </component>
    <p class="mt-2 text-slate-500 dark:text-gray-400">{{ code }}</p>
  </div>
</template>

<script setup lang="ts">
import { t } from '@/i18n'

defineProps<{ code: number; inline?: boolean }>()
</script>
