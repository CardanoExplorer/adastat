import { computed } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import { activeLocale, prepareLanguage, selectLanguage } from '@/i18n'
import locales from '@/i18n/locales'

import AboutUs from '@/views/AboutUs.vue'
import HomePage from '@/views/HomePage.vue'

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

const languageParams = computed(() => ({
  lang: activeLocale.value.code === 'en' ? '' : activeLocale.value.code,
}))

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: languagePrefix,
      children: [
        { path: '', name: 'HomePage', component: HomePage },
        { path: 'about', name: 'AboutUs', component: AboutUs },
      ],
    },
  ],
})

router.beforeEach((to) => {
  if (to.name && to.params.lang !== languageParams.value.lang) {
    return {
      name: to.name,
      params: { ...to.params, ...languageParams.value },
      query: to.query,
      hash: to.hash,
      // Back/Forward has already moved to this entry; correct it without adding a Back step.
      ...(router.options.history.location === to.fullPath ? { replace: true } : {}),
    }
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
      await prepareLanguage()
    }
  }
}

export default router
