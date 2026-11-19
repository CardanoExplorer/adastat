import { readonly, ref } from 'vue'

const active = ref(false)
let stopLifecycle: (() => void) | undefined

export const isActive = readonly(active)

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

  const visibilityChanged = () => {
    if (!document.hidden) {
      startActivity()
    }
  }

  document.addEventListener('visibilitychange', visibilityChanged)
  document.addEventListener('pointermove', startActivity, { passive: true })
  document.addEventListener('keydown', startActivity)
  document.addEventListener('click', startActivity)
  window.addEventListener('popstate', startActivity)
  startActivity()

  const stop = () => {
    if (stopped) {
      return
    }
    stopped = true
    clearInterval(idleTimer)
    document.removeEventListener('visibilitychange', visibilityChanged)
    document.removeEventListener('pointermove', startActivity)
    document.removeEventListener('keydown', startActivity)
    document.removeEventListener('click', startActivity)
    window.removeEventListener('popstate', startActivity)
    active.value = false
    stopLifecycle = undefined
  }
  stopLifecycle = stop
  return stop
}
