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
import {
  type ScrollBehavior,
  type ScrollPosition,
  type ScrollTarget,
  createScrollController,
  getScrollEntryKey,
} from '@/router/scroll'
import { type Modal, committedModalEntry, displayModal, readModal } from '@/utils/modals'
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
import { type TabSettings, getActiveTabOrder, limitList, reorderTabs, selectLimit } from '@/utils/settings'
import { displayPreparedTip, prepareSocketTip } from '@/utils/socket'
import { displayedTable } from '@/utils/table-scroll'
import type { VoteResult, VoteSelection } from '@/utils/votes'

declare module 'vue-router' {
  interface RouteMeta {
    menuSection?: string
    paginated?: boolean
    tabs?: TabSettings
    preparePage?: () => Promise<void>
    prepareData?: (visit: PageVisit, route: RouteLocationNormalizedLoaded) => Promise<PageState>
  }
}

export type NavigationIntent =
  'initial' | 'page' | 'refresh' | 'language' | 'currency' | 'history' | 'selection' | 'tab' | 'modal'
export type NavigationContext = {
  intent: NavigationIntent
  scroll: ScrollTarget
  operationId?: number
  sortKey?: string
  vote?: VoteSelection
}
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
type PreparedPage = { state?: PageState } & (
  { messages: Awaited<ReturnType<typeof prepareLanguage>> } | { error: LoadError }
)
type PendingNavigation = Pick<NavigationContext, 'intent' | 'operationId'> & {
  route: RouteLocationNormalizedLoaded
  position: number
  modal?: Modal
  prepareIndicators: boolean
  visit: PageVisit
  page: Promise<PreparedPage>
  revealed: boolean
  vote?: VoteResult | Promise<VoteResult>
}
let pending: PendingNavigation | undefined
const scroll = createScrollController<PageState>()
let nextOperationId = 0
const navigationOperations = new Map<number, (result: NavigationResult) => void>()
let stopWatchingErrors: (() => void) | undefined

// Supply the router before installation starts the first navigation.
export const initializeNavigation = (instance: Router) => {
  router = instance
  stopWatchingErrors = watch(
    [displayedPageState, () => displayedPageState.value?.errorCode],
    ([state, error], [previous, previousError]) => {
      if (state && state === previous && error !== previousError) {
        scroll.pageErrorChanged(state, error !== undefined)
      }
    },
    { flush: 'post' }
  )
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

export const captureNavigation = (
  intent: NavigationIntent,
  history: RouterHistory,
  pageStateId = history.state.pageStateId
): NavigationContext => {
  let behavior: ScrollBehavior = 'top'
  if (intent === 'history') {
    behavior = 'history'
  } else if (
    intent === 'language' ||
    intent === 'modal' ||
    (intent === 'currency' && !getPageCurrencyDependencies()?.rows)
  ) {
    behavior = 'preserve'
  } else if (intent === 'selection') {
    behavior = 'table'
  } else if (intent === 'tab') {
    behavior = 'tab'
  }
  const entryKey =
    typeof pageStateId === 'string' ? getScrollEntryKey(pageStateId, history.state.position as number) : undefined
  return {
    intent,
    scroll: scroll.capture(behavior, entryKey, history.state.scroll as ScrollPosition | null | false),
  }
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
    const display = loadError.value
      ? 'frontend-error'
      : document.querySelector('main [data-page-error]')
        ? 'page-error'
        : 'page'
    const focusKey = scroll.rendered(display, navigation.visit.canRestoreHistoryScroll)
    if (!loadError.value) {
      retainPageVisit(navigation.visit.id)
    }
    initialNavigation = false
    isPreparing.value = false
    if (focusKey) {
      // The newly mounted header becomes focusable once Vue removes inert.
      await nextTick()
      if (pending === navigation) {
        displayedTable()?.focusControl(focusKey)
      }
    }
    if (navigation.operationId !== undefined) {
      navigationOperations.get(navigation.operationId)?.('ready')
    }
  }
}

export const prepareSelection = (state: PageState, load: () => Promise<PageSelectionResult | undefined>) =>
  scroll.prepareSelection(state, load)

const prepareRows = (state: PageState) => scroll.prepareRows(state, () => preparePageRows(state))

// Every modal entry waits for the same page work, but only Vote Details waits
// for its transaction. Back can reveal the page while that transaction continues.
const presentNavigation = async (navigation: PendingNavigation) => {
  const { visit, modal } = navigation
  const vote = modal === 'vote_details' ? (navigation.vote ?? visit.prepareVote()) : undefined
  navigation.vote = vote
  if (vote instanceof Promise) {
    isPreparing.value = true
    isScrollLocked.value = true
  }
  const page = await navigation.page
  const result = 'error' in page ? undefined : await vote
  if (pending !== navigation) {
    return
  }

  navigation.vote = result
  if (!navigation.revealed) {
    if ('error' in page) {
      loadError.value = page.error
      document.documentElement.lang = page.error.locale.code
    } else {
      applyLanguage(page.messages)
      loadError.value = undefined
    }
    displayedPageStateId.value = visit.id
    displayedPageState.value = page.state
    if (navigation.prepareIndicators) {
      displayPreparedTip()
    }
    navigation.revealed = true
  }
  displayModal(visit.id, modal, navigation.position, result)
  displayedRoute.value = navigation.route
  hasPrepared.value = true
  if (!isPreparing.value && navigation.operationId !== undefined) {
    await nextTick()
    if (pending === navigation) {
      navigationOperations.get(navigation.operationId)?.('ready')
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
  const entryKey = getScrollEntryKey(pageStateId, position)
  const modal = readModal(history.state.modal)
  committedModalEntry.value = { pageStateId, modal }
  const { scroll: target, sortKey, vote, ...transition } = context

  if (context.intent === 'tab' && to.meta.tabs && pending?.visit.id === pageStateId && displayedPageState.value) {
    const navigation = { ...pending, ...transition, route: to, position, modal, operationId: context.operationId }
    pending = navigation
    scroll.begin({ state: displayedPageState.value, key: entryKey, target }, 'tab')
    selectPageTab(displayedPageState.value, to.hash.slice(1))
    const rows = prepareRows(displayedPageState.value)
    displayedRoute.value = to
    displayModal(pageStateId, modal, position)
    await rows
    await nextTick()
    if (pending === navigation && context.operationId !== undefined) {
      navigationOperations.get(context.operationId)?.('ready')
    }
    return
  }

  if (pending?.visit.id === pageStateId && (context.intent === 'modal' || context.intent === 'history')) {
    // Modal history shares the live visit, including unfinished preparation and
    // its original deadlines. Older entries never restore an older page scroll.
    scroll.moveEntry(entryKey)
    const navigation = { ...pending, route: to, position, modal, operationId: context.operationId }
    pending = navigation
    if (vote) {
      navigation.visit.selectVote(vote)
      navigation.vote = undefined
    }
    return presentNavigation(navigation)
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
  if (context.intent === 'selection') {
    // This page-1 reset will replace the table. Measure it before the overlay takes focus.
    const table = displayedTable()
    target.tableLeft = table?.region.scrollLeft
    target.control = table?.captureControl(sortKey)
  }
  isPreparing.value = true
  isScrollLocked.value = true
  const locale = activeLocale.value
  const visit = preparePageVisit(pageStateId, context.intent === 'refresh', to)
  const preserveScroll = context.intent === 'language' || (context.intent === 'currency' && !visit.currency?.rows)
  scroll.begin(
    { state: visit.state, key: entryKey, target },
    context.intent === 'history' ? 'history' : preserveScroll ? 'preserve' : 'page'
  )
  if (context.intent === 'currency' && displayedPageState.value === visit.state) {
    // Keep the covered page's values and currency labels together until preparation
    // reveals the new context, including when a dictionary is still loading.
    displayedPageState.value = { ...visit.state }
  }
  const preparePageData = async () => {
    const state = await to.meta.prepareData?.(visit, to)
    // A data preparer can resolve invalid pagination locally, before registering a page request.
    if (!to.meta.prepareData || (prepareIndicators && !visit.hasPageRequest)) {
      await prepareSocketTip(controller.signal)
    }
    return state
  }
  const preparePage = async (): Promise<PreparedPage> => {
    let errorKind: LoadError['kind'] = 'page'
    try {
      const [messages, , pageState] = await Promise.all([
        prepareLanguage(locale).catch((error) => {
          errorKind = 'language'
          // A page error can already be visible while its dictionary is still loading.
          if (
            generation === currentGeneration &&
            displayedRoute.value === pending?.route &&
            loadError.value?.kind === 'page'
          ) {
            loadError.value = { kind: errorKind, locale }
          }
          throw error
        }),
        to.meta.preparePage?.(),
        preparePageData(),
      ])

      if (generation === currentGeneration) {
        void prepareRows(visit.state)
      }
      return { messages, state: pageState ?? (to.meta.tabs ? visit.state : undefined) }
    } catch (error) {
      if (generation === currentGeneration) {
        console.error(error)
      }
      return {
        error: { kind: errorKind, locale },
        state: to.meta.prepareData || to.meta.tabs ? visit.state : undefined,
      }
    } finally {
      controller.abort()
      if (preparation === controller) {
        preparation = undefined
      }
    }
  }
  const navigation: PendingNavigation = {
    ...transition,
    route: to,
    position,
    modal,
    prepareIndicators,
    visit,
    page: preparePage(),
    revealed: false,
    vote: pending?.visit === visit ? pending.vote : undefined,
  }
  pending = navigation
  return presentNavigation(navigation)
}

export const stopNavigation = () => {
  generation++
  preparation?.abort()
  preparation = undefined
  pending = undefined
  stopWatchingErrors?.()
  scroll.stop()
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
  if (resolved.name) {
    const firstPage = resolved.meta.paginated && resolved.query.page === '1'
    const normalized = router.resolve({
      name: resolved.name,
      params: { ...resolved.params, ...languageParams.value },
      query: firstPage ? { ...resolved.query, page: undefined } : resolved.query,
      hash: resolved.hash,
    })
    if (firstPage || normalized.path !== resolved.path) {
      return normalized
    }
  }
  // Resolving again by name re-encodes the original query (for example, %20 as +).
  return resolved
}

export const normalizePage = (to: string, pageStateId?: unknown) => {
  const route = resolvePage(to)
  const { tabs } = route.meta
  const fragment = route.hash.slice(1)
  if (tabs?.ids.includes(fragment)) {
    const savedTab = readVisitTab(pageStateId, tabs)
    // Reconcile older entries of this visit. Only unconditional tab IDs can also
    // be canonicalized on entry without consulting this item's main response.
    if ((savedTab && savedTab !== fragment) || !tabs.availableWhen?.[fragment]) {
      return router.resolve({ path: route.path, query: route.query, hash: '#' + (savedTab ?? fragment) })
    }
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
    tabOrder.value.includes(id)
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

export const changeTabOrder = (from: string, to: string) => {
  const settings = displayedRoute.value.meta.tabs
  if (settings && tabOrder.value.length && !isPreparing.value && !loadError.value) {
    reorderTabs(settings, from, to, displayedPageState.value?.data)
  }
}

const canChangeSelection = (state: PageState) => {
  return displayedPageState.value === state && !isPreparing.value && !loadError.value && state.loadingTab === undefined
}

const changeSelection = async (state: PageState, selection: PageSelection) => {
  const route = displayedRoute.value
  if (!route.meta.tabs && Number(route.query.page ?? 1) > 1) {
    // The reset creates a new visit; the source retains its previous selection.
    const navigation = captureNavigation('selection', router.options.history)
    const sortKey = 'sorting' in selection ? selection.sorting.key : undefined
    await trackNavigation((operationId) =>
      router.push({
        name: route.name!,
        params: route.params,
        query: { ...route.query, page: undefined },
        hash: route.hash,
        state: { navigation: { ...navigation, sortKey, operationId } },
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
const loadingTab = computed(() => (route.value.meta.tabs ? displayedPageState.value?.loadingTab : undefined))
const tabOrder = computed<string[]>((previous) => {
  const tabs = route.value.meta.tabs
  const state = tabs?.availableWhen ? displayedPageState.value : undefined
  const order =
    tabs && (!tabs.availableWhen || (state?.data && !state.errorCode)) ? getActiveTabOrder(tabs, state?.data) : []
  // Refreshing main data should only interrupt a tab drag when the tab order actually changes.
  return previous?.length === order.length && order.every((id, index) => id === previous[index]) ? previous : order
})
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
  changeTabOrder,
  changeLimit,
  changeSort,
  changeFilter,
})
