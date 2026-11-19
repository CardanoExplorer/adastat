import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import {
  type NavigationFailure,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw,
  type Router,
  type RouterHistory,
  START_LOCATION,
} from 'vue-router'

import { activeLocale, applyLanguage, prepareLanguage, selectLanguage } from '@/i18n'
import type { Locale } from '@/i18n'
import { activeCurrency, selectCurrency } from '@/i18n/currency'
import locales from '@/i18n/locales'
import { type Modal, activeModal, displayedModal, readModal } from '@/utils/modals'
import {
  type PageSelection,
  type PageSelectionResult,
  type PageState,
  type PageVisit,
  changePageSelection,
  getPageCurrencyDependencies,
  numberedPage,
  preparePageRows,
  preparePageVisit,
  readVisitTab,
  retainPageVisit,
  selectPageFilter,
  selectPageSort,
  selectPageTab,
} from '@/utils/page'
import { type TabSettings, getActiveTabOrder, limitList, selectLimit } from '@/utils/settings'
import { displayPreparedTip, prepareSocketTip } from '@/utils/socket'

declare module 'vue-router' {
  interface RouteMeta {
    menuSection?: string
    tabs?: TabSettings
    preparePage?: () => Promise<void>
    prepareData?: (visit: PageVisit, route: RouteLocationNormalizedLoaded) => Promise<PageState>
  }
}

type ScrollPosition = { left: number; top: number }
type ScrollTarget = ScrollPosition & { tableHeaderTop?: number; tabBarTop?: number }
export type NavigationIntent =
  'initial' | 'page' | 'refresh' | 'language' | 'currency' | 'history' | 'selection' | 'tab' | 'modal'
export type NavigationContext = { intent: NavigationIntent; scroll: ScrollTarget; operationId?: number }
export type NavigationResult = 'ready' | 'cancelled'
export type LoadError = { kind: 'language' | 'page'; locale: Locale }
export type PageLocation =
  string | (Exclude<RouteLocationRaw, string> & { replace?: never; force?: never; state?: never })

export const languageParams = computed(() => ({
  lang: activeLocale.value.code === 'en' ? '' : activeLocale.value.code,
}))

export const displayedRoute = shallowRef<RouteLocationNormalizedLoaded>(START_LOCATION)
export const displayedPageStateId = ref<string>()
export const displayedPageState = shallowRef<PageState>()
export const loadError = shallowRef<LoadError>()
export const isPreparing = ref(false)
export const isScrollLocked = ref(false)
export const hasPrepared = ref(false)

let router: Router
let generation = 0
let initialNavigation = true
let preparation: AbortController | undefined
let displayedPosition: number | undefined
let pending:
  | (NavigationContext & {
      route: RouteLocationNormalizedLoaded
      pageStateId: string
      position: number
      modal?: Modal
      prepareIndicators: boolean
    })
  | undefined
type SelectionScroll = { state: PageState; scroll: ScrollTarget; result?: PageSelectionResult }
let pendingSelection: SelectionScroll | undefined
let pendingRowsScroll: { state: PageState; scroll: ScrollTarget; ready: boolean } | undefined
let nextOperationId = 0
const navigationOperations = new Map<number, (result: NavigationResult) => void>()
// Vue Router can otherwise save the retained page's scroll for a destination never displayed.
const scrollPositions = new Map<number, ScrollTarget>()

// Supply the router before installation starts the first navigation.
export const initializeNavigation = (instance: Router) => {
  router = instance
}

export const trackNavigation = (
  start: (operationId: number) => Promise<NavigationFailure | void>
): Promise<NavigationResult> => {
  const operationId = ++nextOperationId
  return new Promise((resolve, reject) => {
    const finish = (result: NavigationResult) => {
      navigationOperations.delete(operationId)
      resolve(result)
    }
    const fail = (error: unknown) => {
      navigationOperations.delete(operationId)
      reject(error)
    }
    navigationOperations.set(operationId, finish)
    try {
      void start(operationId).then((failure) => {
        if (failure) {
          finish('cancelled')
        }
      }, fail)
    } catch (error) {
      fail(error)
    }
  })
}

const saveScrollPosition = (position: number, scroll: ScrollTarget) => {
  scrollPositions.set(position, scroll)
  try {
    sessionStorage.setItem(`navigation.scroll.${position}`, JSON.stringify(scroll))
  } catch {
    // A failed write must not discard this document's latest position.
  }
}

const resolveScrollTarget = (target: ScrollTarget): ScrollPosition => {
  const anchor = document.querySelector(
    target.tabBarTop === undefined ? 'main [data-table-header]' : 'main [data-tab-bar]'
  )
  const anchorTop = target.tabBarTop ?? target.tableHeaderTop
  const top =
    anchorTop !== undefined && anchor ? window.scrollY + anchor.getBoundingClientRect().top - anchorTop : target.top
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

const captureTabScroll = (): ScrollTarget => {
  const scroll: ScrollTarget = { left: window.scrollX, top: window.scrollY }
  const bar = document.querySelector('main [data-tab-bar]')
  if (bar) {
    scroll.tabBarTop = bar.getBoundingClientRect().top
  }
  return scroll
}

const getScrollPosition = (position: number): ScrollTarget | undefined => {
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
      const scroll: ScrollTarget = { left: saved.left, top: saved.top }
      if (
        'tableHeaderTop' in saved &&
        typeof saved.tableHeaderTop === 'number' &&
        Number.isFinite(saved.tableHeaderTop)
      ) {
        scroll.tableHeaderTop = saved.tableHeaderTop
      }
      if ('tabBarTop' in saved && typeof saved.tabBarTop === 'number' && Number.isFinite(saved.tabBarTop)) {
        scroll.tabBarTop = saved.tabBarTop
      }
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
  } else if (
    intent === 'language' ||
    intent === 'modal' ||
    (intent === 'currency' && !getPageCurrencyDependencies()?.rows)
  ) {
    scroll =
      canCaptureScroll && displayedPosition === history.state.position ? currentScroll : (pending?.scroll ?? scroll)
  } else if (intent === 'selection') {
    scroll = captureTableScroll()
  } else if (intent === 'tab') {
    scroll = captureTabScroll()
  }
  return { intent, scroll }
}

export const completeNavigation = async (to: RouteLocationNormalizedLoaded) => {
  if (initialNavigation) {
    // Keep startup interaction and scroll blocked until the rendered fonts settle.
    await document.fonts.ready
  }

  const navigation = pending
  if (isPreparing.value && navigation?.route === to && displayedRoute.value === to) {
    // Restore the scrollbar's layout before scrolling, while the overlay still blocks the page.
    isScrollLocked.value = false
    displayedPosition = navigation.position
    // API errors use the transition's scroll target. Module and dictionary errors
    // temporarily show at the top, retaining that target for recovery.
    if (loadError.value) {
      window.scrollTo({ left: 0, top: 0, behavior: 'instant' })
    } else {
      retainPageVisit(navigation.pageStateId)
      const selection =
        pendingSelection?.result?.isCurrent() && pendingSelection.state === displayedPageState.value
          ? pendingSelection
          : undefined
      const rowsScroll =
        pendingRowsScroll?.ready && pendingRowsScroll.state === displayedPageState.value ? pendingRowsScroll : undefined
      const scroll = resolveScrollTarget(selection?.scroll ?? rowsScroll?.scroll ?? navigation.scroll)
      window.scrollTo({ ...scroll, behavior: 'instant' })
      saveScrollPosition(navigation.position, scroll)
      if (selection) {
        pendingSelection = undefined
      }
      if (rowsScroll) {
        pendingRowsScroll = undefined
      }
    }
    initialNavigation = false
    isPreparing.value = false
    if (navigation.operationId !== undefined) {
      navigationOperations.get(navigation.operationId)?.('ready')
    }
  }
}

export const prepareSelection = async (state: PageState, load: () => Promise<PageSelectionResult | undefined>) => {
  pendingRowsScroll = undefined
  const position = displayedPosition
  const pageStateId = displayedPageStateId.value
  const selection: SelectionScroll = { state, scroll: captureTableScroll() }
  const saveSelectionScroll = (scroll: ScrollTarget) => {
    if (position !== undefined) {
      saveScrollPosition(position, scroll)
    }
    if (pending && pending.pageStateId === pageStateId) {
      pending.scroll = scroll
      if (pending.position !== position) {
        saveScrollPosition(pending.position, scroll)
      }
    }
  }
  pendingSelection = selection
  // A settled promise may belong to a cancelled request. The row owner decides
  // whether its scroll still applies, including after deferred page preparation.
  selection.result = await load()
  if (pendingSelection === selection && selection.result?.isCurrent()) {
    // The result may settle behind a dictionary error after modal history changes
    // the current entry. Retain its target for both entries of the same visit.
    saveSelectionScroll(selection.scroll)
    await nextTick()
    if (
      pendingSelection === selection &&
      selection.result.isCurrent() &&
      displayedPageState.value === state &&
      !isPreparing.value &&
      !loadError.value
    ) {
      const scroll = resolveScrollTarget(selection.scroll)
      window.scrollTo({ ...scroll, behavior: 'instant' })
      saveSelectionScroll(scroll)
      pendingSelection = undefined
    }
  } else if (pendingSelection === selection) {
    pendingSelection = undefined
  }
}

const resolveTab = (tabs: TabSettings, hash: string, savedTab?: string) => {
  const order = getActiveTabOrder(tabs)
  const requested = savedTab ?? hash.slice(1)
  return order.includes(requested) ? requested : order[0]
}

const prepareRows = async (state: PageState) => {
  const restoration = pendingRowsScroll
  await preparePageRows(state)
  if (restoration?.state === state && pendingRowsScroll === restoration) {
    // Restore scroll only after the requested panel's rows or error are rendered.
    // Keep the original target through modal or language changes during loading.
    restoration.ready = true
    await nextTick()
    if (
      pendingRowsScroll === restoration &&
      displayedPageState.value === state &&
      !isPreparing.value &&
      !loadError.value
    ) {
      const scroll = resolveScrollTarget(restoration.scroll)
      window.scrollTo({ ...scroll, behavior: 'instant' })
      if (displayedPosition !== undefined) {
        saveScrollPosition(displayedPosition, scroll)
      }
      if (pending) {
        pending.scroll = scroll
      }
      pendingRowsScroll = undefined
    }
  }
}

export const prepareNavigation = async (
  to: RouteLocationNormalizedLoaded,
  history: RouterHistory,
  context: NavigationContext
) => {
  // A committed destination supersedes earlier operations, including ones still in guards.
  // Their promises must not resolve successfully when this different page becomes ready.
  for (const [operationId, finish] of navigationOperations) {
    if (operationId !== context.operationId) {
      finish('cancelled')
    }
  }
  const pageStateId = history.state.pageStateId as string
  const position = history.state.position as number
  const modal = readModal(history.state.modal)
  activeModal.value = modal

  if (context.intent === 'tab' && pending?.pageStateId === pageStateId && displayedPageState.value) {
    const navigation = { ...pending, ...context, route: to, position, modal, operationId: context.operationId }
    pending = navigation
    pendingRowsScroll = { state: displayedPageState.value, scroll: context.scroll, ready: false }
    selectPageTab(displayedPageState.value, to.hash.slice(1) || undefined)
    const rows = prepareRows(displayedPageState.value)
    displayedPosition = position
    displayedRoute.value = to
    displayedModal.value = modal
    saveScrollPosition(position, navigation.scroll)
    await rows
    await nextTick()
    if (pending === navigation && context.operationId !== undefined) {
      navigationOperations.get(context.operationId)?.('ready')
    }
    return
  }

  if (pending?.pageStateId === pageStateId && (context.intent === 'modal' || context.intent === 'history')) {
    // Modal history shares the live visit, including unfinished preparation and
    // its original deadlines. Older entries never restore an older page scroll.
    const previousRoute = pending.route
    if (!isPreparing.value && !loadError.value) {
      pending.scroll = { left: window.scrollX, top: window.scrollY }
    }
    Object.assign(pending, { route: to, position, modal, operationId: context.operationId })
    saveScrollPosition(position, pending.scroll)
    if (!isPreparing.value) {
      displayedPosition = position
      displayedRoute.value = to
      displayedModal.value = modal
      await nextTick()
      if (pending?.route === to && context.operationId !== undefined) {
        navigationOperations.get(context.operationId)?.('ready')
      }
    } else if (displayedRoute.value === previousRoute) {
      // The prepared layout may already be waiting for onRouteRendered.
      displayedRoute.value = to
      displayedModal.value = modal
    }
    return
  }

  // Language and modal changes preserve the displayed indicators. A language
  // change during foreground preparation or its module/dictionary error recovery
  // still needs that visit's prepared tip.
  const prepareIndicators =
    context.intent !== 'language' ||
    ((isPreparing.value || loadError.value !== undefined) && pending?.prepareIndicators === true)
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
    pageStateId,
    position,
    modal,
    prepareIndicators,
  }
  const visit = preparePageVisit(
    navigation.pageStateId,
    navigation.intent === 'refresh',
    to.meta.prepareData !== undefined
  )
  if (to.meta.tabs) {
    visit.selectTab(resolveTab(to.meta.tabs, to.hash, readVisitTab(pageStateId)))
  }
  if (pendingSelection?.state !== visit.state) {
    pendingSelection = undefined
  }
  if (context.intent === 'history' && to.meta.tabs) {
    // Register restoration before modules, translations, or main data can fail.
    // Recovery can start rows under another intent while keeping this visit's target.
    pendingRowsScroll = { state: visit.state, scroll: context.scroll, ready: false }
  } else if (pendingRowsScroll?.state !== visit.state) {
    pendingRowsScroll = undefined
  }
  if (context.intent === 'currency' && displayedPageState.value === visit.state) {
    // Keep the covered page's values and currency labels together until preparation
    // reveals the new context, including when a dictionary is still loading.
    displayedPageState.value = { ...visit.state }
  }
  pending = navigation
  saveScrollPosition(navigation.position, navigation.scroll)
  let errorKind: LoadError['kind'] = 'page'

  try {
    const [messages, , pageState] = await Promise.all([
      prepareLanguage(locale).catch((error) => {
        errorKind = 'language'
        // A page error can already be visible while its dictionary is still loading.
        if (
          generation === currentGeneration &&
          displayedRoute.value === navigation.route &&
          loadError.value?.kind === 'page'
        ) {
          loadError.value = { kind: errorKind, locale }
        }
        throw error
      }),
      to.meta.preparePage?.(),
      to.meta.prepareData?.(visit, to),
      to.meta.prepareData ? undefined : prepareSocketTip(controller.signal),
    ])

    if (generation === currentGeneration) {
      applyLanguage(messages)
      loadError.value = undefined
      void prepareRows(visit.state)
      displayedPageStateId.value = navigation.pageStateId
      displayedPageState.value = pageState ?? (to.meta.tabs ? visit.state : undefined)
      displayedModal.value = navigation.modal
      displayedRoute.value = navigation.route
      hasPrepared.value = true
    }
  } catch (error) {
    if (generation === currentGeneration) {
      loadError.value = { kind: errorKind, locale }
      document.documentElement.lang = locale.code
      displayedPageStateId.value = navigation.pageStateId
      displayedPageState.value = to.meta.prepareData || to.meta.tabs ? visit.state : undefined
      displayedModal.value = navigation.modal
      displayedRoute.value = navigation.route
      hasPrepared.value = true
      console.error(error)
    }
  } finally {
    if (generation === currentGeneration && navigation.prepareIndicators) {
      displayPreparedTip()
    }
    controller.abort()
    if (preparation === controller) {
      preparation = undefined
    }
  }
}

export const stopNavigation = () => {
  generation++
  preparation?.abort()
  preparation = undefined
  pending = undefined
  pendingSelection = undefined
  pendingRowsScroll = undefined
  for (const finish of navigationOperations.values()) {
    finish('cancelled')
  }
  isPreparing.value = false
  isScrollLocked.value = false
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

export const normalizePage = (to: string, pageStateId?: unknown) => {
  const route = resolvePage(to)
  if (route.meta.tabs && route.hash) {
    const tab = resolveTab(route.meta.tabs, route.hash, readVisitTab(pageStateId))
    return router.resolve({ path: route.path, query: route.query, hash: tab ? `#${tab}` : '' })
  }
  return route
}

export const openPage = async (to: PageLocation) => {
  const history = router.options.history
  const destination = normalizePage(resolvePage(to).fullPath)
  const sameUrl = destination.fullPath === normalizePage(router.currentRoute.value.fullPath).fullPath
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
      const history = router.options.history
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

export const changeCurrency = async (code: string) => {
  const previous = activeCurrency.value
  selectCurrency(code)
  const dependencies = getPageCurrencyDependencies()
  if (activeCurrency.value !== previous && (dependencies?.main || dependencies?.rows)) {
    const route = router.currentRoute.value
    const history = router.options.history
    await trackNavigation((operationId) =>
      router.replace({
        path: route.path,
        query: route.query,
        hash: route.hash,
        force: true,
        state: { navigation: { ...captureNavigation('currency', history), operationId } },
      })
    )
  }
}

export const changeTab = async (id: string): Promise<NavigationResult> => {
  const route = displayedRoute.value
  const state = displayedPageState.value
  if (
    state &&
    route.meta.tabs &&
    !isPreparing.value &&
    !loadError.value &&
    id !== (state.loadingTab ?? state.tab) &&
    getActiveTabOrder(route.meta.tabs).includes(id)
  ) {
    const history = router.options.history
    return trackNavigation((operationId) =>
      router.replace({
        path: route.path,
        query: route.query,
        hash: `#${id}`,
        state: { navigation: { ...captureNavigation('tab', history), operationId } },
      })
    )
  }
  return 'cancelled'
}

const canChangeSelection = (state: PageState) => {
  return displayedPageState.value === state && !isPreparing.value && !loadError.value && state.loadingTab === undefined
}

const changeSelection = async (state: PageState, selection: PageSelection) => {
  const route = displayedRoute.value
  if (!route.meta.tabs && Number(route.query.page ?? 1) > 1) {
    // The reset creates a new visit; the source retains its previous selection.
    const history = router.options.history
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

const route = computed(() => displayedRoute.value)
const page = computed(() => numberedPage(route.value.query.page) ?? 1)
const tab = computed(() => (route.value.meta.tabs ? displayedPageState.value?.tab : undefined))
const loadingTab = computed(() => {
  const state = route.value.meta.tabs ? displayedPageState.value : undefined
  const isLoadingInitial =
    state?.isLoadingRows &&
    state.rows === undefined &&
    state.sortHandling === undefined &&
    state.filterHandling === undefined &&
    !state.isLoadingLimit
  return state?.loadingTab ?? (isLoadingInitial ? state.tab : undefined)
})
const tabOrder = computed(() => (route.value.meta.tabs ? getActiveTabOrder(route.value.meta.tabs) : []))
const preparing = computed(() => isPreparing.value)

// UI reads the displayed page; Vue Router retains its own URL and navigation lifecycle.
export const useNavigation = () => ({
  route,
  page,
  tab,
  loadingTab,
  tabOrder,
  isPreparing: preparing,
  resolve: (to: PageLocation) => resolvePage(to),
  openPage,
  changeLanguage,
  changeCurrency,
  changeTab,
  changeLimit,
  changeSort,
  changeFilter,
})
