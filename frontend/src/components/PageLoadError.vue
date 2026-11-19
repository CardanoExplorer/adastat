<template>
  <p role="alert">{{ error.locale.error }}</p>
  <label v-if="error.kind === 'language'" class="flex items-center gap-2">
    <span>{{ error.locale.language }}</span>
    <select
      :value="hasExplicitLanguage ? activeLocale.code : ''"
      class="max-w-full rounded border border-slate-300 bg-sky-50 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
      @change="$emit('changeLanguage', ($event.target as HTMLSelectElement).value)">
      <option v-if="!hasExplicitLanguage" value="" disabled>{{ error.locale.language }}</option>
      <option v-for="locale in locales" :key="locale.code" :value="locale.code" :lang="locale.code">
        {{ locale.title }}
      </option>
    </select>
  </label>
</template>

<script setup lang="ts">
import { activeLocale, hasExplicitLanguage } from '@/i18n'
import locales from '@/i18n/locales'
import type { LoadError } from '@/router/navigation'

defineProps<{ error: LoadError }>()
defineEmits<{ changeLanguage: [code: string] }>()
</script>
