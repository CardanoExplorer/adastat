import { nextTick, ref, shallowRef, watch } from 'vue'
import { START_LOCATION } from 'vue-router'
import type { RouteLocationNormalized, RouteLocationNormalizedLoaded, RouterHistory } from 'vue-router'

import { activeLocale, applyLanguage, prepareLanguage } from '@/i18n'
import type { Locale } from '@/i18n'

declare module 'vue-router' {
  interface RouteMeta {
    preparePage?: () => Promise<void>
  }
}

type ScrollPosition = { left: number; top: number }
type LoadError = { kind: 'language' | 'page'; locale: Locale }

export const displayedRoute = shallowRef<RouteLocationNormalizedLoaded>(START_LOCATION)
export const loadError = shallowRef<LoadError>()
export const isPreparing = ref(false)
export const hasPrepared = ref(false)

let generation = 0
let displayedPosition: number | undefined
let destinationScroll: ScrollPosition | undefined
let pending: { route: RouteLocationNormalized; position: number; scroll?: ScrollPosition } | undefined
// Vue Router can otherwise save the retained page's scroll for a destination never displayed.
const scrollPositions = new Map<number, ScrollPosition>()

export function captureNavigationScroll(
  to: RouteLocationNormalized,
  from: RouteLocationNormalizedLoaded,
  history: RouterHistory
) {
  const currentScroll = { left: window.scrollX, top: window.scrollY }
  if (!isPreparing.value && displayedPosition !== undefined) {
    scrollPositions.set(displayedPosition, currentScroll)
  }

  const languageOnly = to.name === from.name && to.params.lang !== from.params.lang
  if (from === START_LOCATION) {
    destinationScroll = { left: 0, top: 0 }
  } else if (history.location === (to.redirectedFrom ?? to).fullPath) {
    // Preserve Vue Router's saved position before language normalization replaces this entry.
    const savedPosition = history.state.scroll as ScrollPosition | null | false
    destinationScroll = scrollPositions.get(history.state.position as number) ?? (savedPosition || undefined)
  } else if (languageOnly) {
    destinationScroll = from === displayedRoute.value ? currentScroll : pending?.scroll
  } else {
    destinationScroll = { left: 0, top: 0 }
  }
}

export function setNavigationScroll(to: RouteLocationNormalized, savedPosition: ScrollPosition | null) {
  if (pending?.route === to) {
    pending.scroll ??= savedPosition ?? { left: 0, top: 0 }
    scrollPositions.set(pending.position, pending.scroll)
  }
}

export async function prepareNavigation(to: RouteLocationNormalizedLoaded, history: RouterHistory) {
  const currentGeneration = ++generation
  isPreparing.value = true
  const locale = activeLocale.value
  const navigation: {
    route: RouteLocationNormalizedLoaded
    position: number
    scroll?: ScrollPosition
  } = { route: to, position: history.state.position as number, scroll: destinationScroll }
  pending = navigation
  let errorKind: LoadError['kind'] = 'page'

  try {
    const [messages] = await Promise.all([
      prepareLanguage(locale).catch((error) => {
        errorKind = 'language'
        // A page error can already be visible while its dictionary is still loading.
        if (generation === currentGeneration && displayedRoute.value === to && loadError.value?.kind === 'page') {
          loadError.value = { kind: errorKind, locale }
        }
        throw error
      }),
      to.meta.preparePage?.(),
    ])

    if (generation === currentGeneration) {
      applyLanguage(locale, messages)
      loadError.value = undefined
      displayedRoute.value = to
      displayedPosition = navigation.position
      hasPrepared.value = true
    }
  } catch (error) {
    if (generation === currentGeneration) {
      loadError.value = { kind: errorKind, locale }
      document.documentElement.lang = locale.code
      displayedRoute.value = to
      displayedPosition = navigation.position
      hasPrepared.value = true
      console.error(error)
    }
  }

  await nextTick()
  if (generation === currentGeneration) {
    if (navigation.scroll) {
      window.scrollTo({ ...navigation.scroll, behavior: 'instant' })
    }
    isPreparing.value = false
  }
}

export function whenNavigationReady(): Promise<void> {
  return new Promise((resolve) => {
    if (isPreparing.value) {
      const stop = watch(isPreparing, (preparing) => {
        if (!preparing) {
          stop()
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}
