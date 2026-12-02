import { createWebHistory } from 'vue-router'
import type { HistoryState } from 'vue-router'

import { discardForwardSearch } from '@/utils/search'

import { captureNavigation } from './navigation'
import type { NavigationContext } from './navigation'

type NavigationState = HistoryState & { navigation?: NavigationContext }

const readPageStateId = (value: unknown) => {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

const createPageStateId = () => {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, '0')).join('')
}

export const createNavigationHistory = (base: string, normalize: (to: string, pageStateId?: string) => string) => {
  const history = createWebHistory(base)
  const { push, replace, listen } = history
  let initial = true
  let navigation: NavigationContext | undefined

  // Assign visits when the router commits history, before destination preparation starts.
  history.push = (to, state) => {
    const { navigation: context, ...entryState } = (state ?? {}) as NavigationState
    const nextNavigation = context ?? captureNavigation(initial ? 'initial' : 'page', history)
    push(to, { ...entryState, pageStateId: readPageStateId(entryState.pageStateId) ?? createPageStateId() })
    discardForwardSearch(history.state.position as number)
    navigation = nextNavigation
    initial = false
  }

  history.replace = (to, state) => {
    const { navigation: context, ...entryState } = (state ?? {}) as NavigationState
    const nextNavigation = context ?? captureNavigation(initial ? 'initial' : 'page', history)
    replace(to, {
      ...entryState,
      pageStateId:
        readPageStateId(entryState.pageStateId) ?? readPageStateId(history.state.pageStateId) ?? createPageStateId(),
    })
    navigation = nextNavigation
    initial = false
  }

  history.listen = (listener) =>
    listen((to, from, info) => {
      const savedId = readPageStateId(history.state.pageStateId)
      const pageStateId = savedId ?? createPageStateId()
      const context = captureNavigation('history', history, pageStateId)
      const destination = normalize(to, savedId)
      if (destination !== to || savedId === undefined) {
        // Normalize this traversed entry before Router starts its navigation. This
        // remains the same history operation, with its captured restoration target.
        replace(destination, { pageStateId, scroll: history.state.scroll })
      }
      navigation = context
      listener(destination, from, info)
    })

  return Object.assign(history, {
    // Router calls afterEach synchronously after a successful commit. Cancelled
    // pushes never publish their context; the next history event supplies its own.
    consumeNavigation() {
      const context = navigation
      navigation = undefined
      if (context === undefined) {
        throw new Error('Missing navigation context')
      }
      return context
    },
  })
}
