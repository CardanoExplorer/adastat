<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

import messages from '@/i18n/locales/en'
</script>

<template>
  <div class="min-h-dvh bg-sky-50 text-slate-950 dark:bg-gray-900 dark:text-gray-100">
    <header class="border-b border-slate-200 dark:border-gray-700">
      <div class="mx-auto flex max-w-5xl flex-wrap items-center gap-6 px-4 py-4">
        <RouterLink :to="{ name: 'HomePage' }" class="text-xl font-semibold">AdaStat</RouterLink>
        <nav :aria-label="messages.menu" class="flex flex-wrap gap-2">
          <RouterLink
            :to="{ name: 'HomePage' }"
            class="rounded px-3 py-2 hover:bg-sky-100 dark:hover:bg-gray-800"
            exact-active-class="bg-sky-100 font-semibold dark:bg-gray-800">
            {{ messages.home }}
          </RouterLink>
          <RouterLink
            :to="{ name: 'AboutUs' }"
            class="rounded px-3 py-2 hover:bg-sky-100 dark:hover:bg-gray-800"
            exact-active-class="bg-sky-100 font-semibold dark:bg-gray-800">
            {{ messages.about._ }}
          </RouterLink>
        </nav>
      </div>
    </header>
    <main class="mx-auto max-w-5xl px-4 py-8">
      <RouterView />
    </main>
  </div>
</template>
