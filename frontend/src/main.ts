import { createApp, nextTick } from 'vue'

import App from '@/App.vue'
import { initializeLanguage, prepareLanguage } from '@/i18n'
import router from '@/router'

initializeLanguage(router.resolve(router.options.history.location).params.lang)

const app = createApp(App).use(router)

// Load application styles without blocking the HTML loader's first paint.
Promise.all([router.isReady().then(prepareLanguage), import('@/main.css')])
  .then(async () => {
    app.mount('#app')
    await nextTick()
    document.getElementById('app-loader')?.remove()
  })
  .catch((error) => {
    document.documentElement.classList.add('app-error')
    console.error(error)
  })
