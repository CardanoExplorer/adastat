import { readonly, ref } from 'vue'

const active = ref(false)
const visibleSince = ref<number>()
let stopLifecycle: (() => void) | undefined

export const isActive = readonly(active)
export const tabVisibleSince = readonly(visibleSince)

export const initializeActivity = () => {
  if (stopLifecycle) {
    return stopLifecycle
  }

  let idleTimer: number | undefined
  let idleMinutes = 0
  let stopped = false

  const checkActivity = () => {
    idleTimer = window.setInterval(() => {
      idleMinutes++
      if (idleMinutes > (document.hidden ? 1 : 4)) {
        clearInterval(idleTimer)
        active.value = false
      }
    }, 60_000)
  }

  const startActivity = () => {
    idleMinutes = 0
    if (!active.value) {
      checkActivity()
      active.value = true
    }
  }

  const updateVisibility = () => {
    visibleSince.value = document.hidden ? undefined : performance.now()
  }

  const visibilityChanged = () => {
    updateVisibility()
    if (visibleSince.value !== undefined) {
      startActivity()
    }
  }

  document.addEventListener('visibilitychange', visibilityChanged)
  document.addEventListener('pointermove', startActivity, { passive: true })
  document.addEventListener('wheel', startActivity, { passive: true })
  document.addEventListener('keydown', startActivity)
  document.addEventListener('click', startActivity)
  window.addEventListener('popstate', startActivity)
  updateVisibility()
  startActivity()

  const stop = () => {
    if (stopped) {
      return
    }
    stopped = true
    clearInterval(idleTimer)
    document.removeEventListener('visibilitychange', visibilityChanged)
    document.removeEventListener('pointermove', startActivity)
    document.removeEventListener('wheel', startActivity)
    document.removeEventListener('keydown', startActivity)
    document.removeEventListener('click', startActivity)
    window.removeEventListener('popstate', startActivity)
    active.value = false
    visibleSince.value = undefined
    stopLifecycle = undefined
  }
  stopLifecycle = stop
  return stop
}
