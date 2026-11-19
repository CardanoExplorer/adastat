import { createApp } from 'vue'

import App from '@/App.vue'
import { initializeLanguage } from '@/i18n'
import { initializeCurrency } from '@/i18n/currency'
import router from '@/router'
import { whenNavigationReady } from '@/router/navigation'

initializeLanguage(router.resolve(router.options.history.location).params.lang)
initializeCurrency()

const app = createApp(App).use(router)

// Load application styles without blocking the HTML loader's first paint.
Promise.all([router.isReady(), import('@/main.css')])
  .then(async () => {
    app.mount('#app')
    await whenNavigationReady()
    document.getElementById('app-loader')?.remove()
  })
  .catch((error) => {
    document.documentElement.classList.add('app-error')
    console.error(error)
  })
