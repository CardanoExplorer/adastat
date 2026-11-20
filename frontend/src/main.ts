import { createApp } from 'vue'

import App from '@/App.vue'
import { initializeLanguage } from '@/i18n'
import { initializeCurrency } from '@/i18n/currency'
import { initializeFormats } from '@/i18n/formats'
import router from '@/router'
import { initializeNavigation, stopNavigation, whenNavigationReady } from '@/router/navigation'
import { initializeActivity } from '@/utils/activity'
import { initializeModals } from '@/utils/modals'
import { stopPageRequests } from '@/utils/page'
import { initializePageUpdates } from '@/utils/page-updates'
import { stopSearch } from '@/utils/search'
import { initializeAppearance, initializeLimit } from '@/utils/settings'
import { initializeSocket } from '@/utils/socket'

import PageLink from '@/components/PageLink.vue'

declare module 'vue' {
  interface GlobalComponents {
    PageLink: typeof PageLink
  }
}

initializeLanguage(router.resolve(router.options.history.location).params.lang)
initializeCurrency()
const stopAppearance = initializeAppearance()
const stopFormats = initializeFormats()
initializeLimit()
initializeNavigation(router)

const stopActivity = initializeActivity()
const stopModals = initializeModals()
const stopSocket = initializeSocket()
const stopPageUpdates = initializePageUpdates()
const stop = () => {
  stopFormats()
  stopAppearance()
  stopPageUpdates()
  stopNavigation()
  stopModals()
  stopSearch()
  stopPageRequests()
  stopSocket()
  stopActivity()
}
const app = createApp(App).use(router)
app.component('PageLink', PageLink)
app.onUnmount(stop)
import.meta.hot?.dispose(stop)

// Load application styles without blocking the HTML loader's first paint.
Promise.all([router.isReady(), import('@/main.css')])
  .then(async () => {
    app.mount('#app')
    await whenNavigationReady()
    const loader = document.getElementById('app-loader')
    if (loader) {
      loader.classList.add('opacity-0')
      await Promise.allSettled(loader.getAnimations().map((animation) => animation.finished))
      loader.remove()
    }
  })
  .catch((error) => {
    stop()
    document.documentElement.classList.add('app-error')
    console.error(error)
  })
