import { type Component, computed, defineComponent, h } from 'vue'
import { type RouteLocationRaw, type RouteMeta, createRouter } from 'vue-router'
import { onRouteRendered } from 'vue-router/experimental'

import { activeLocale, selectLanguage } from '@/i18n'
import locales from '@/i18n/locales'
import { prepareBlocks } from '@/utils/blocks'
import { prepareGovActions } from '@/utils/gov-actions'
import { changePageSelection, selectPageFilter, selectPageSort } from '@/utils/page'
import type { PageSelection, PageState } from '@/utils/page'
import { limitList, selectLimit } from '@/utils/settings'

import PageLoadError from '@/components/PageLoadError.vue'

import { createNavigationHistory } from './history'
import {
  captureNavigation,
  completeNavigation,
  displayedPageState,
  displayedPageStateId,
  displayedRoute,
  isPreparing,
  loadError,
  prepareNavigation,
  prepareSelection,
  trackNavigation,
} from './navigation'

export type PageLocation =
  string | (Exclude<RouteLocationRaw, string> & { replace?: never; force?: never; state?: never })

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

const languageParams = computed(() => ({
  lang: activeLocale.value.code === 'en' ? '' : activeLocale.value.code,
}))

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

export const resolvePage = (to: PageLocation, currentLocation = displayedRoute.value) => {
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

export const openPage = async (to: PageLocation) => {
  const destination = resolvePage(to)
  const sameUrl = destination.fullPath === resolvePage(router.currentRoute.value.fullPath).fullPath
  const refresh = sameUrl && !history.state.modal
  // force bypasses Router's duplicate suppression. replace preserves the visit
  // and Forward history; other page links start a distinct visit through push.
  return trackNavigation((operationId) =>
    router.push({
      path: destination.path,
      query: destination.query,
      hash: destination.hash,
      replace: refresh,
      force: sameUrl,
      state: { navigation: { ...captureNavigation(refresh ? 'refresh' : 'page', history), operationId } },
    })
  )
}

export const changeLanguage = async (code: string) => {
  const locale = locales.find((locale) => locale.code === code)
  if (locale) {
    const languageChanged = locale !== activeLocale.value
    selectLanguage(locale)

    if (languageChanged) {
      const route = router.currentRoute.value
      await trackNavigation((operationId) =>
        router.replace({
          name: route.name!,
          params: { ...route.params, ...languageParams.value },
          query: route.query,
          hash: route.hash,
          state: { navigation: { ...captureNavigation('language', history), operationId } },
        })
      )
    }
  }
}

const canChangeSelection = (state: PageState) => {
  return displayedPageState.value === state && !isPreparing.value && !loadError.value
}

const changeSelection = async (state: PageState, selection: PageSelection) => {
  const route = displayedRoute.value
  if (Number(route.query.page ?? 1) > 1) {
    // The reset creates a new visit; the source retains its previous selection.
    await trackNavigation((operationId) =>
      router.push({
        name: route.name!,
        params: route.params,
        query: { ...route.query, page: undefined },
        hash: route.hash,
        state: { navigation: { ...captureNavigation('selection', history), operationId } },
      })
    )
  } else {
    await prepareSelection(state, () => changePageSelection(state, selection))
  }
}

export const changeLimit = async (state: PageState, value: number) => {
  const limit = limitList.find((limit) => limit === value)
  if (limit !== undefined && canChangeSelection(state)) {
    selectLimit(limit)
    if (limit !== state.limit) {
      await changeSelection(state, { limit })
    }
  }
}

export const changeSort = async (state: PageState, key: string) => {
  if (canChangeSelection(state)) {
    const sorting = selectPageSort(state, key)
    if (sorting) {
      await changeSelection(state, { sorting })
    }
  }
}

export const changeFilter = async (state: PageState, key: string, value: string) => {
  if (canChangeSelection(state)) {
    const filters = selectPageFilter(state, key, value)
    if (filters) {
      await changeSelection(state, { filters, filterHandling: key || 'all' })
    }
  }
}

export default router
