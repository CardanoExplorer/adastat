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

  // Assign visits when the router commits history, before destination preparation starts.
  history.push = (to, state) => {
    push(to, { ...state, pageStateId: readPageStateId(state?.pageStateId) ?? createPageStateId() })
  }

  history.replace = (to, state) => {
    replace(to, {
      ...state,
      pageStateId:
        readPageStateId(state?.pageStateId) ?? readPageStateId(history.state.pageStateId) ?? createPageStateId(),
    })
  }

  history.listen = (listener) =>
    listen((to, from, info) => {
      if (readPageStateId(history.state.pageStateId) === undefined) {
        // Older entries need an association without losing the router's scroll fallback.
        history.replace(to, { scroll: history.state.scroll })
      }
      listener(to, from, info)
    })

  return history
}
