import { nextTick, ref, shallowRef, watch } from 'vue'
import { START_LOCATION } from 'vue-router'
import type { RouteLocationNormalized, RouteLocationNormalizedLoaded, RouterHistory } from 'vue-router'

import { activeLocale, applyLanguage, prepareLanguage } from '@/i18n'
import type { Locale } from '@/i18n'
import { preparePageVisit } from '@/utils/page'
import type { PageState, PageVisit } from '@/utils/page'
import { prepareSocketTip } from '@/utils/socket'

declare module 'vue-router' {
  interface RouteMeta {
    preparePage?: () => Promise<void>
    prepareData?: (visit: PageVisit, route: RouteLocationNormalizedLoaded) => Promise<PageState>
  }
}

type ScrollPosition = { left: number; top: number }
type ScrollTarget = ScrollPosition & { tableHeaderTop?: number }
export type NavigationIntent = 'initial' | 'page' | 'refresh' | 'language' | 'history' | 'selection'
export type NavigationContext = { intent: NavigationIntent; scroll: ScrollTarget }
export type LoadError = { kind: 'language' | 'page'; locale: Locale }

export const displayedRoute = shallowRef<RouteLocationNormalizedLoaded>(START_LOCATION)
export const displayedPageStateId = ref<string>()
export const displayedPageState = shallowRef<PageState>()
export const loadError = shallowRef<LoadError>()
export const isPreparing = ref(false)
export const isScrollLocked = ref(false)
export const hasPrepared = ref(false)

let generation = 0
let preparation: AbortController | undefined
let displayedPosition: number | undefined
let pending: (NavigationContext & { route: RouteLocationNormalized; pageStateId: string; position: number }) | undefined
let pendingSelection: { state: PageState; scroll: ScrollTarget; ready: boolean } | undefined
// Vue Router can otherwise save the retained page's scroll for a destination never displayed.
const scrollPositions = new Map<number, ScrollPosition>()

const saveScrollPosition = (position: number, scroll: ScrollPosition) => {
  scrollPositions.set(position, scroll)
  try {
    sessionStorage.setItem(`navigation.scroll.${position}`, JSON.stringify(scroll))
  } catch {
    // A failed write must not discard this document's latest position.
  }
}

const resolveScrollTarget = (target: ScrollTarget): ScrollPosition => {
  const header = document.querySelector('main [data-table-header]')
  const top =
    target.tableHeaderTop !== undefined && header
      ? window.scrollY + header.getBoundingClientRect().top - target.tableHeaderTop
      : target.top
  return { left: target.left, top: Math.max(0, top) }
}

const captureTableScroll = (): ScrollTarget => {
  const scroll: ScrollTarget = { left: window.scrollX, top: window.scrollY }
  const header = document.querySelector('main [data-table-header]')
  if (header) {
    const siteHeaderBottom = document.querySelector('#page > header')?.getBoundingClientRect().bottom ?? 0
    scroll.tableHeaderTop = Math.max(header.getBoundingClientRect().top, siteHeaderBottom)
    scroll.top = resolveScrollTarget(scroll).top
  }
  return scroll
}

const getScrollPosition = (position: number): ScrollPosition | undefined => {
  const cached = scrollPositions.get(position)
  if (cached) {
    return cached
  }

  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(`navigation.scroll.${position}`) ?? 'null')
    if (
      typeof saved === 'object' &&
      saved !== null &&
      'left' in saved &&
      typeof saved.left === 'number' &&
      Number.isFinite(saved.left) &&
      'top' in saved &&
      typeof saved.top === 'number' &&
      Number.isFinite(saved.top)
    ) {
      const scroll = { left: saved.left, top: saved.top }
      scrollPositions.set(position, scroll)
      return scroll
    }
  } catch {
    // Unavailable storage or malformed data leaves the router's fallback usable.
  }
}

export const captureNavigation = (intent: NavigationIntent, history: RouterHistory): NavigationContext => {
  const currentScroll = { left: window.scrollX, top: window.scrollY }
  // A module or dictionary error must not overwrite the page's restoration target.
  const canCaptureScroll = !isPreparing.value && !loadError.value
  if (canCaptureScroll && displayedPosition !== undefined) {
    saveScrollPosition(displayedPosition, currentScroll)
  }

  let scroll: ScrollTarget = { left: 0, top: 0 }
  if (intent === 'history') {
    // Capture the destination entry before normalization can replace its scroll fallback.
    const savedPosition = history.state.scroll as ScrollPosition | null | false
    scroll = getScrollPosition(history.state.position as number) ?? (savedPosition || scroll)
  } else if (intent === 'language') {
    scroll =
      canCaptureScroll && displayedPosition === history.state.position ? currentScroll : (pending?.scroll ?? scroll)
  } else if (intent === 'selection') {
    scroll = captureTableScroll()
  }
  return { intent, scroll }
}

export const completeNavigation = (to: RouteLocationNormalizedLoaded) => {
  if (isPreparing.value && pending?.route === to && displayedRoute.value === to) {
    // Restore the scrollbar's layout before scrolling, while the overlay still blocks the page.
    isScrollLocked.value = false
    displayedPosition = pending.position
    // API errors use the transition's scroll target. Module and dictionary errors
    // temporarily show at the top, retaining that target for recovery.
    if (loadError.value) {
      window.scrollTo({ left: 0, top: 0, behavior: 'instant' })
    } else {
      const selection =
        pendingSelection?.ready && pendingSelection.state === displayedPageState.value ? pendingSelection : undefined
      const scroll = resolveScrollTarget(selection?.scroll ?? pending.scroll)
      window.scrollTo({ ...scroll, behavior: 'instant' })
      saveScrollPosition(pending.position, scroll)
      if (selection) {
        pendingSelection = undefined
      }
    }
    isPreparing.value = false
  }
}

export const prepareSelection = async (state: PageState, load: () => Promise<void>) => {
  const selection = { state, scroll: captureTableScroll(), ready: false }
  pendingSelection = selection
  await load()
  if (pendingSelection === selection) {
    selection.ready = true
    await nextTick()
    if (
      pendingSelection === selection &&
      displayedPageState.value === state &&
      !isPreparing.value &&
      !loadError.value
    ) {
      const scroll = resolveScrollTarget(selection.scroll)
      window.scrollTo({ ...scroll, behavior: 'instant' })
      if (displayedPosition !== undefined) {
        saveScrollPosition(displayedPosition, scroll)
      }
      pendingSelection = undefined
    }
  }
}

export const prepareNavigation = async (
  to: RouteLocationNormalizedLoaded,
  history: RouterHistory,
  context: NavigationContext
) => {
  const currentGeneration = ++generation
  // Changing display preparation cancels only its WS wait. The visit owns API
  // requests, so language changes preserve their original operations and deadlines.
  preparation?.abort()
  const controller = new AbortController()
  preparation = controller
  isPreparing.value = true
  isScrollLocked.value = true
  const locale = activeLocale.value
  const navigation = {
    ...context,
    route: to,
    pageStateId: history.state.pageStateId as string,
    position: history.state.position as number,
  }
  const visit = preparePageVisit(
    navigation.pageStateId,
    navigation.intent === 'refresh',
    to.meta.prepareData !== undefined
  )
  if (pendingSelection?.state !== visit.state) {
    pendingSelection = undefined
  }
  pending = navigation
  saveScrollPosition(navigation.position, { left: navigation.scroll.left, top: navigation.scroll.top })
  let errorKind: LoadError['kind'] = 'page'

  try {
    const [messages, , pageState] = await Promise.all([
      prepareLanguage(locale).catch((error) => {
        errorKind = 'language'
        // A page error can already be visible while its dictionary is still loading.
        if (generation === currentGeneration && displayedRoute.value === to && loadError.value?.kind === 'page') {
          loadError.value = { kind: errorKind, locale }
        }
        throw error
      }),
      to.meta.preparePage?.(),
      to.meta.prepareData?.(visit, to),
      to.meta.prepareData ? undefined : prepareSocketTip(controller.signal),
    ])

    if (generation === currentGeneration) {
      applyLanguage(locale, messages)
      loadError.value = undefined
      displayedPageStateId.value = navigation.pageStateId
      displayedPageState.value = pageState
      displayedRoute.value = to
      hasPrepared.value = true
    }
  } catch (error) {
    if (generation === currentGeneration) {
      loadError.value = { kind: errorKind, locale }
      document.documentElement.lang = locale.code
      displayedPageStateId.value = navigation.pageStateId
      displayedPageState.value = to.meta.prepareData ? visit.state : undefined
      displayedRoute.value = to
      hasPrepared.value = true
      console.error(error)
    }
  } finally {
    controller.abort()
    if (preparation === controller) {
      preparation = undefined
    }
  }
}

export const whenNavigationReady = (): Promise<void> => {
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
