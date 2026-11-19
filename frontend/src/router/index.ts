import { type Component, defineComponent, h } from 'vue'
import { type RouteMeta, createRouter } from 'vue-router'
import { onRouteRendered } from 'vue-router/experimental'

import locales from '@/i18n/locales'
import { prepareBlocks } from '@/utils/blocks'
import { prepareEpochs } from '@/utils/epochs'
import { prepareGovActions } from '@/utils/gov-actions'

import PageLoadError from '@/components/PageLoadError.vue'

import { createNavigationHistory } from './history'
import {
  changeLanguage,
  completeNavigation,
  displayedPageState,
  displayedPageStateId,
  languageParams,
  loadError,
  prepareNavigation,
  resolvePage,
} from './navigation'

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

// Vue Router receives an eager wrapper; the module is loaded after the URL is committed.
const lazyPage = (load?: () => Promise<{ default: Component }>, prepareData?: RouteMeta['prepareData']) => {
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

const history = createNavigationHistory(import.meta.env.BASE_URL, (to) => {
  const route = router.resolve(to)
  return route.name && (route.params.lang ?? '') !== languageParams.value.lang ? resolvePage(to).fullPath : to
})
const router = createRouter({
  history,
  routes: [
    {
      path: languagePrefix,
      children: [
        { path: '', name: 'HomePage', ...lazyPage(() => import('@/views/HomePage.vue')) },
        { path: 'about', name: 'AboutUs', ...lazyPage(() => import('@/views/AboutUs.vue')) },
        { path: 'blocks', name: 'blocks', ...lazyPage(() => import('@/views/BlockList.vue'), prepareBlocks) },
        { path: 'epochs', name: 'epochs', ...lazyPage(() => import('@/views/EpochList.vue'), prepareEpochs) },
        {
          path: 'epochs/:id(0|[1-9]\\d*)',
          name: 'epoch',
          ...lazyPage(() => import('@/views/EpochItem.vue')),
        },
        {
          path: 'governances',
          name: 'gov_actions',
          ...lazyPage(() => import('@/views/GovActionList.vue'), prepareGovActions),
        },
      ],
    },
    // Keep the existing empty layout for routes awaiting migration.
    { path: '/:pathMatch(.*)*', ...lazyPage() },
  ],
})

router.beforeEach((to) => {
  if (to.name && (to.params.lang ?? '') !== languageParams.value.lang) {
    return {
      name: to.name,
      params: { ...to.params, ...languageParams.value },
      query: to.query,
      hash: to.hash,
    }
  }
})

router.afterEach((to, _from, failure) => {
  if (!failure) {
    void prepareNavigation(to, history, history.consumeNavigation())
  }
})

export default router
