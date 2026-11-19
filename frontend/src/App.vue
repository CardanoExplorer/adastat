<script setup lang="ts">
import { provide, shallowReactive, watch } from 'vue'
import { RouterLink, RouterView, routeLocationKey, routerKey } from 'vue-router'
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

import { activeLocale, t } from '@/i18n'
import locales from '@/i18n/locales'
import router, { changeLanguage } from '@/router'
import { displayedRoute, hasPrepared, isPreparing, loadError } from '@/router/navigation'

// Retained views and links must resolve against the displayed route while the URL moves ahead.
const route = {} as RouteLocationNormalizedLoaded
for (const key of Object.keys(displayedRoute.value) as (keyof RouteLocationNormalizedLoaded)[]) {
  Object.defineProperty(route, key, { get: () => displayedRoute.value[key], enumerable: true })
}
provide(routeLocationKey, shallowReactive(route))
provide(routerKey, {
  ...router,
  currentRoute: displayedRoute,
  resolve: (to: RouteLocationRaw, currentLocation = displayedRoute.value) => router.resolve(to, currentLocation),
})

watch(
  () => hasPrepared.value && isPreparing.value,
  (preparing, _previous, onCleanup) => {
    if (preparing) {
      const body = document.body
      const { overflow, paddingRight } = body.style
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + scrollbarWidth}px`
      body.style.overflow = 'hidden'
      onCleanup(() => {
        body.style.overflow = overflow
        body.style.paddingRight = paddingRight
      })
    }
  },
  { flush: 'sync' }
)

function reloadPage() {
  window.location.reload()
}
</script>

<template>
  <div
    v-if="hasPrepared"
    :inert="isPreparing"
    :aria-busy="isPreparing"
    class="min-h-dvh bg-sky-50 text-slate-950 dark:bg-gray-900 dark:text-gray-100">
    <main
      v-if="loadError"
      :lang="loadError.locale.code"
      class="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4 py-8">
      <p role="alert">{{ loadError.kind === 'language' ? loadError.locale.error : loadError.locale.pageError }}</p>
      <div class="flex flex-wrap items-end gap-4">
        <button
          type="button"
          class="rounded border border-slate-300 px-3 py-2 hover:bg-sky-100 dark:border-gray-600 dark:hover:bg-gray-800"
          @click="reloadPage">
          {{ loadError.locale.reload }}
        </button>
        <label v-if="loadError.kind === 'language'" class="flex flex-col gap-2">
          <span>{{ loadError.locale.language }}</span>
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
        <RouterView :route="displayedRoute" />
      </main>
    </template>
  </div>
  <div
    v-if="hasPrepared && isPreparing"
    data-navigation-overlay
    :lang="activeLocale.code"
    role="status"
    class="fixed inset-0 z-90 overflow-hidden bg-sky-50/50 dark:bg-gray-900/60">
    <div
      class="absolute top-0 left-0 h-0.5 w-full animate-loadbar-indicator bg-sky-500 motion-reduce:animate-none"
      aria-hidden="true" />
    <span class="sr-only">{{ activeLocale.loading }}</span>
  </div>
</template>
