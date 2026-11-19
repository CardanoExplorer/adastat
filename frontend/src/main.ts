import { createApp, nextTick } from 'vue'

import App from '@/App.vue'
import router from '@/router'

const app = createApp(App).use(router)

// Load application styles without blocking the HTML loader's first paint.
Promise.all([router.isReady(), import('@/main.css')])
  .then(async () => {
    app.mount('#app')
    await nextTick()
    document.getElementById('app-loader')?.remove()
  })
  .catch((error) => {
    document.documentElement.classList.add('app-error')
    console.error(error)
  })
