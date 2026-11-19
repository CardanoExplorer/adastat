<script setup lang="ts">
import { activeLocale } from '@/i18n'
import locales from '@/i18n/locales'
import type { LoadError } from '@/router/navigation'

defineProps<{ error: LoadError }>()
defineEmits<{ changeLanguage: [code: string] }>()

function reloadPage() {
  window.location.reload()
}
</script>

<template>
  <p role="alert">{{ error.kind === 'language' ? error.locale.error : error.locale.pageError }}</p>
  <div class="flex flex-wrap items-end gap-4">
    <button
      type="button"
      class="rounded border border-slate-300 px-3 py-2 hover:bg-sky-100 dark:border-gray-600 dark:hover:bg-gray-800"
      @click="reloadPage">
      {{ error.locale.reload }}
    </button>
    <label v-if="error.kind === 'language'" class="flex flex-col gap-2">
      <span>{{ error.locale.language }}</span>
      <select
        :value="activeLocale.code"
        class="max-w-full rounded border border-slate-300 bg-sky-50 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
        @change="$emit('changeLanguage', ($event.target as HTMLSelectElement).value)">
        <option v-for="locale in locales" :key="locale.code" :value="locale.code" :lang="locale.code">
          {{ locale.title }}
        </option>
      </select>
    </label>
  </div>
</template>
