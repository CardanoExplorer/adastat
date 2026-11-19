import { computed, defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import { activeLocale, selectLanguage } from '@/i18n'
import locales from '@/i18n/locales'

import { captureNavigationScroll, prepareNavigation, setNavigationScroll, whenNavigationReady } from './navigation'

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

const languageParams = computed(() => ({
  lang: activeLocale.value.code === 'en' ? '' : activeLocale.value.code,
}))

// Vue Router receives an eager wrapper; the module is loaded after the URL is committed.
function lazyPage(load: () => Promise<{ default: Component }>) {
  let page: Component | undefined

  return {
    component: defineComponent({
      name: 'RoutePage',
      setup: () => () => (page ? h(page) : null),
    }),
    meta: {
      async preparePage() {
        page = (await load()).default
      },
    },
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: languagePrefix,
      children: [
        { path: '', name: 'HomePage', ...lazyPage(() => import('@/views/HomePage.vue')) },
        { path: 'about', name: 'AboutUs', ...lazyPage(() => import('@/views/AboutUs.vue')) },
      ],
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    setNavigationScroll(to, savedPosition)
    return false
  },
})

router.beforeEach((to, from) => {
  if (to.name && (to.params.lang ?? '') !== languageParams.value.lang) {
    return {
      name: to.name,
      params: { ...to.params, ...languageParams.value },
      query: to.query,
      hash: to.hash,
      // Back/Forward has already moved to this entry; correct it without adding a Back step.
      ...(router.options.history.location === to.fullPath ? { replace: true } : {}),
    }
  } else {
    captureNavigationScroll(to, from, router.options.history)
  }
})

router.afterEach((to, _from, failure) => {
  if (!failure) {
    void prepareNavigation(to, router.options.history)
  }
})

export async function changeLanguage(code: string) {
  const locale = locales.find((locale) => locale.code === code)
  if (locale && locale !== activeLocale.value) {
    selectLanguage(locale)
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

export default router
