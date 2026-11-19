import { createWebHistory } from 'vue-router'

function readPageStateId(value: unknown) {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function createPageStateId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, '0')).join('')
}

export function createNavigationHistory(base: string) {
  const history = createWebHistory(base)
  const { push, replace, listen } = history
  let refreshRequested = false

  // Assign visits when the router commits history, before destination preparation starts.
  history.push = (to, state) => {
    const { pageRefresh, ...entryState } = state ?? {}
    push(to, { ...entryState, pageStateId: readPageStateId(entryState.pageStateId) ?? createPageStateId() })
    refreshRequested = pageRefresh === true
  }

  history.replace = (to, state) => {
    const { pageRefresh, ...entryState } = state ?? {}
    replace(to, {
      ...entryState,
      pageStateId:
        readPageStateId(entryState.pageStateId) ?? readPageStateId(history.state.pageStateId) ?? createPageStateId(),
    })
    refreshRequested = pageRefresh === true
  }

  history.listen = (listener) =>
    listen((to, from, info) => {
      if (readPageStateId(history.state.pageStateId) === undefined) {
        // Older entries need an association without losing the router's scroll fallback.
        history.replace(to, { scroll: history.state.scroll })
      }
      refreshRequested = false
      listener(to, from, info)
    })

  return Object.assign(history, {
    // The intent belongs to this committed navigation, never to a stored entry.
    consumeRefresh() {
      const refresh = refreshRequested
      refreshRequested = false
      return refresh
    },
  })
}
