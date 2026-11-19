<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

import { activeLocale, failedLocale, isLoadingLocale, t } from '@/i18n'
import locales from '@/i18n/locales'
import { changeLanguage } from '@/router'

function reloadPage() {
  window.location.reload()
}
</script>

<template>
  <div class="min-h-dvh bg-sky-50 text-slate-950 dark:bg-gray-900 dark:text-gray-100">
    <main
      v-if="failedLocale"
      :lang="failedLocale.code"
      :aria-busy="isLoadingLocale"
      class="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4 py-8">
      <p role="alert">{{ failedLocale.error }}</p>
      <div class="flex flex-wrap items-end gap-4">
        <button
          type="button"
          class="rounded border border-slate-300 px-3 py-2 hover:bg-sky-100 dark:border-gray-600 dark:hover:bg-gray-800"
          @click="reloadPage">
          {{ failedLocale.reload }}
        </button>
        <label class="flex flex-col gap-2">
          <span>{{ failedLocale.language }}</span>
          <select
            :value="activeLocale.code"
            class="max-w-full rounded border border-slate-300 bg-sky-50 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
            @change="changeLanguage(($event.target as HTMLSelectElement).value)">
            <option v-for="locale in locales" :key="locale.code" :value="locale.code" :lang="locale.code">
              {{ locale.title }}
            </option>
          </select>
        </label>
      </div>
    </main>
    <template v-else>
      <header class="border-b border-slate-200 dark:border-gray-700">
        <div class="mx-auto flex max-w-5xl flex-wrap items-center gap-6 px-4 py-4">
          <RouterLink :to="{ name: 'HomePage' }" class="text-xl font-semibold">AdaStat</RouterLink>
          <nav :aria-label="t('menu')" class="flex flex-wrap gap-2">
            <RouterLink
              :to="{ name: 'HomePage' }"
              class="rounded px-3 py-2 hover:bg-sky-100 dark:hover:bg-gray-800"
              exact-active-class="bg-sky-100 font-semibold dark:bg-gray-800">
              {{ t('home') }}
            </RouterLink>
            <RouterLink
              :to="{ name: 'AboutUs' }"
              class="rounded px-3 py-2 hover:bg-sky-100 dark:hover:bg-gray-800"
              exact-active-class="bg-sky-100 font-semibold dark:bg-gray-800">
              {{ t('about') }}
            </RouterLink>
          </nav>
        </div>
      </header>
      <main class="mx-auto max-w-5xl px-4 py-8">
        <RouterView />
      </main>
    </template>
  </div>
</template>
