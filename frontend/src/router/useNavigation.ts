import { computed } from 'vue'

import { numberedPage } from '@/utils/page'

import {
  type PageLocation,
  changeFilter,
  changeLanguage,
  changeLimit,
  changeSort,
  openPage,
  resolvePage,
} from './index'
import { displayedRoute, isPreparing } from './navigation'

export type { PageLocation } from './index'
export type { NavigationResult } from './navigation'

const route = computed(() => displayedRoute.value)
const page = computed(() => numberedPage(route.value.query.page) ?? 1)
const preparing = computed(() => isPreparing.value)

// UI reads the displayed page; Vue Router retains its own URL and navigation lifecycle.
export const useNavigation = () => ({
  route,
  page,
  isPreparing: preparing,
  resolve: (to: PageLocation) => resolvePage(to),
  openPage,
  changeLanguage,
  changeLimit,
  changeSort,
  changeFilter,
})
