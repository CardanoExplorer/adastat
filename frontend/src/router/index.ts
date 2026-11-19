import { createRouter, createWebHistory } from 'vue-router'

import AboutUs from '@/views/AboutUs.vue'
import HomePage from '@/views/HomePage.vue'

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'HomePage', component: HomePage },
    { path: '/about', name: 'AboutUs', component: AboutUs },
  ],
})
