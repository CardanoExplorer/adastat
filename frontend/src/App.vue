<script setup lang="ts">
import { provide, shallowReactive, watch } from 'vue'
import { RouterLink, RouterView, routeLocationKey, routerKey } from 'vue-router'
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

import { activeLocale, t } from '@/i18n'
import router from '@/router'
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
  { flush: 'sync', immediate: true }
)
</script>

<template>
  <div
    v-if="hasPrepared"
    :inert="isPreparing"
    :aria-busy="isPreparing"
    class="min-h-dvh bg-sky-50 text-slate-950 dark:bg-gray-900 dark:text-gray-100">
    <header v-if="!loadError" class="border-b border-slate-200 dark:border-gray-700">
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
    <main
      :lang="loadError?.locale.code"
      :class="
        loadError
          ? 'mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4 py-8'
          : 'mx-auto max-w-5xl px-4 py-8'
      ">
      <RouterView :route="displayedRoute" />
    </main>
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
