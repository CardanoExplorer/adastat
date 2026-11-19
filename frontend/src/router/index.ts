import { computed, defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { createRouter } from 'vue-router'
import type { RouteLocationNormalizedLoaded, RouteLocationRaw, RouteMeta } from 'vue-router'
import { onRouteRendered } from 'vue-router/experimental'

import { activeLocale, selectLanguage } from '@/i18n'
import locales from '@/i18n/locales'
import { prepareBlocks } from '@/utils/blocks'

import PageLoadError from '@/components/PageLoadError.vue'

import { createNavigationHistory } from './history'
import {
  captureNavigationScroll,
  completeNavigation,
  displayedPageState,
  displayedPageStateId,
  loadError,
  prepareNavigation,
  whenNavigationReady,
} from './navigation'

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

const languageParams = computed(() => ({
  lang: activeLocale.value.code === 'en' ? '' : activeLocale.value.code,
}))

// Vue Router receives an eager wrapper; the module is loaded after the URL is committed.
function lazyPage(load?: () => Promise<{ default: Component }>, prepareData?: RouteMeta['prepareData']) {
  let page: Component | undefined

  return {
    component: defineComponent({
      name: 'RoutePage',
      setup() {
        // Unmounting the previous wrapper must only remove its own callback.
        onRouteRendered((to) => completeNavigation(to))
        return () =>
          loadError.value
            ? h(PageLoadError, { error: loadError.value, onChangeLanguage: changeLanguage })
            : page
              ? h(page, {
                  key: displayedPageStateId.value,
                  ...(prepareData ? { state: displayedPageState.value } : {}),
                })
              : null
      },
    }),
    meta: {
      prepareData,
      async preparePage() {
        if (load) {
          page = (await load()).default
        }
      },
    },
  }
}

if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

const history = createNavigationHistory(import.meta.env.BASE_URL)
const router = createRouter({
  history,
  routes: [
    {
      path: languagePrefix,
      children: [
        { path: '', name: 'HomePage', ...lazyPage(() => import('@/views/HomePage.vue')) },
        { path: 'about', name: 'AboutUs', ...lazyPage(() => import('@/views/AboutUs.vue')) },
        { path: 'blocks', name: 'blocks', ...lazyPage(() => import('@/views/BlockList.vue'), prepareBlocks) },
      ],
    },
    // Keep the existing empty layout for routes awaiting migration.
    { path: '/:pathMatch(.*)*', ...lazyPage() },
  ],
})

router.beforeEach((to, from) => {
  if (to.name && (to.params.lang ?? '') !== languageParams.value.lang) {
    return {
      name: to.name,
      params: { ...to.params, ...languageParams.value },
      query: to.query,
      hash: to.hash,
      // Back/Forward has already moved to this entry; correct it without adding a Back step.
      // Keep its saved scroll available after a later reload clears the in-memory positions.
      ...(router.options.history.location === to.fullPath
        ? { replace: true, state: { scroll: router.options.history.state.scroll } }
        : {}),
    }
  } else {
    captureNavigationScroll(to, from, router.options.history)
  }
})

router.afterEach((to, from, failure) => {
  if (!failure) {
    const refresh = history.getAction() === 'replace' && to.fullPath === from.fullPath
    void prepareNavigation(to, history, refresh)
  }
})

export function resolvePage(to: RouteLocationRaw, currentLocation?: RouteLocationNormalizedLoaded) {
  const resolved = router.resolve(to, currentLocation)
  return resolved.name
    ? router.resolve({
        name: resolved.name,
        params: { ...resolved.params, ...languageParams.value },
        query: resolved.query,
        hash: resolved.hash,
      })
    : resolved
}

export function openPage(to: RouteLocationRaw, currentLocation?: RouteLocationNormalizedLoaded) {
  const destination = resolvePage(to, currentLocation)
  const sameUrl = destination.fullPath === resolvePage(router.currentRoute.value.fullPath).fullPath
  // force bypasses Router's duplicate suppression. replace preserves the visit
  // and Forward history; other page links start a distinct visit through push.
  return router.push({
    path: destination.path,
    query: destination.query,
    hash: destination.hash,
    replace: sameUrl && !history.state.modal,
    force: sameUrl,
  })
}

export async function changeLanguage(code: string) {
  const locale = locales.find((locale) => locale.code === code)
  if (locale) {
    const languageChanged = locale !== activeLocale.value
    selectLanguage(locale)

    if (languageChanged) {
      const route = router.currentRoute.value
      const failure = await router.replace({
        name: route.name!,
        params: { ...route.params, ...languageParams.value },
        query: route.query,
        hash: route.hash,
      })

      if (!failure && activeLocale.value === locale) {
        await whenNavigationReady()
      }
    }
  }
}

export default router
