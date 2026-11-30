import { computed, ref, shallowReactive, watch } from 'vue'

export const readPreference = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export const writePreference = (key: string, value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // Keep this tab's choice even when preference storage is unavailable.
  }
}

export const themes = ['light', 'dark', 'system'] as const
export const appTheme = ref<(typeof themes)[number]>('dark')
const systemDarkMode = ref(false)
export const darkMode = computed(
  () => appTheme.value === 'dark' || (appTheme.value === 'system' && systemDarkMode.value)
)
export const trendSchemes = [
  { id: 0, class: 'trend-green-red', up: 'text-green-500', down: 'text-pink-500' },
  { id: 1, class: 'trend-red-green', up: 'text-pink-500', down: 'text-green-500' },
  { id: 2, class: 'trend-blue-yellow', up: 'text-sky-500', down: 'text-yellow-500' },
  { id: 3, class: 'trend-yellow-blue', up: 'text-yellow-500', down: 'text-sky-500' },
] as const
export const trendColors = ref<0 | 1 | 2 | 3>(0)

// Save explicit choices even when the active value is unchanged.
export const selectTheme = (value: (typeof themes)[number]) => {
  appTheme.value = value
  // Retain the legacy light/dark choice and persist an explicit System choice too.
  writePreference('theme', value === 'system' ? 'system' : null)
  writePreference('darkmode', value === 'system' ? null : value === 'dark' ? '1' : '0')
}

export const selectTrendColors = (value: (typeof trendSchemes)[number]['id']) => {
  trendColors.value = value
  writePreference('trendcolors', value === 0 ? null : String(value))
}

export const initializeAppearance = () => {
  const savedTheme = readPreference('theme'),
    savedDarkMode = readPreference('darkmode'),
    savedTrendColors = readPreference('trendcolors')
  appTheme.value =
    savedDarkMode === '0' ? 'light' : savedDarkMode === null && savedTheme === 'system' ? 'system' : 'dark'
  trendColors.value = ([0, 1, 2, 3] as const).find((value) => String(value) === savedTrendColors) ?? 0

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)')
  const updateSystemTheme = () => {
    systemDarkMode.value = prefersDark.matches
  }
  updateSystemTheme()
  prefersDark.addEventListener('change', updateSystemTheme)

  const stops = [
    watch(darkMode, (value) => document.documentElement.classList.toggle('dark', value), {
      immediate: true,
      flush: 'sync',
    }),
    watch(
      trendColors,
      (value) => {
        document.documentElement.classList.remove(...trendSchemes.map((scheme) => scheme.class))
        document.documentElement.classList.add(trendSchemes[value].class)
      },
      { immediate: true, flush: 'sync' }
    ),
  ]

  return () => {
    stops.forEach((stop) => stop())
    prefersDark.removeEventListener('change', updateSystemTheme)
  }
}

export const limitList = [12, 24, 48, 96] as const
export type Limit = (typeof limitList)[number]
export const activeLimit = ref<Limit>(12)

export type SortDir = 'asc' | 'desc'
export type Sorting = { key: string; dir: SortDir }
export type SortSettings = { scope: string; keyMap: Record<string, string> }
const activeSorting = new Map<string, Sorting>()

export type Filters = Record<string, string>
export type FilterSettings = {
  scope: string
  options: Record<string, readonly string[]>
  storage?: 'local' | 'session'
}
const activeFilters = new Map<string, Filters>()

export type TabSettings = {
  scope: string
  ids: readonly string[]
  availableWhen?: Record<string, (data: unknown) => boolean>
}
const activeOrders = shallowReactive(new Map<string, string[]>())

const readOrder = (key: string): unknown[] => {
  try {
    const saved: unknown = JSON.parse(readPreference(key) ?? 'null')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export const getOrderedIds = (key: string, ids: readonly string[]) => {
  let order = activeOrders.get(key)
  if (order === undefined) {
    const saved = readOrder(key)
    order = saved.filter((id): id is string => typeof id === 'string')
    if (!order.length && key.endsWith('.cols')) {
      // Older table preferences stored { k, v } records under the API's plural scope.
      const legacyKey = key.replace(/^(account|block|epoch|gov_action)\./, '$1s.')
      for (const item of legacyKey === key ? saved : readOrder(legacyKey)) {
        if (item && typeof item === 'object' && 'k' in item && typeof item.k === 'string') {
          order.push(item.k)
        }
      }
    }
    activeOrders.set(key, order)
  }
  return [...new Set([...order.filter((id) => ids.includes(id)), ...ids])]
}

export const reorderIds = (key: string, ids: readonly string[], from: string, to: string, visible = ids) => {
  const available = getOrderedIds(key, visible)
  if (from !== to && available.includes(from) && available.includes(to)) {
    const target = available.indexOf(to)
    available.splice(available.indexOf(from), 1)
    available.splice(target, 0, from)

    // Keep unavailable items in their saved slots when reordering the visible ones.
    const previous = [...new Set([...activeOrders.get(key)!, ...ids])]
    let index = 0
    const order = previous.map((id) => (available.includes(id) ? available[index++]! : id))
    activeOrders.set(key, order)
    writePreference(key, JSON.stringify(order))
  }
}

const availableTabIds = ({ ids, availableWhen }: TabSettings, data?: unknown) =>
  availableWhen && data !== undefined ? ids.filter((id) => availableWhen[id]?.(data) ?? true) : ids

export const getActiveTabOrder = (settings: TabSettings, data?: unknown) =>
  getOrderedIds(`${settings.scope}.tabs`, availableTabIds(settings, data))

export const reorderTabs = (settings: TabSettings, from: string, to: string, data?: unknown) =>
  reorderIds(`${settings.scope}.tabs`, settings.ids, from, to, availableTabIds(settings, data))

export const normalizeFilters = ({ options }: FilterSettings, value: unknown): Filters => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, selected]) =>
        Object.hasOwn(options, key) && typeof selected === 'string' && options[key]!.includes(selected)
    )
  )
}

export const getActiveFilters = (settings: FilterSettings): Filters => {
  let filters = activeFilters.get(settings.scope)
  if (filters === undefined) {
    let saved: unknown
    try {
      const storage = settings.storage === 'session' ? sessionStorage : localStorage
      saved = JSON.parse(storage.getItem(`${settings.scope}.filters`) ?? 'null')
    } catch {
      // An absent or invalid preference starts this scope without filters.
    }
    filters = normalizeFilters(settings, saved)
    activeFilters.set(settings.scope, filters)
  }
  return filters
}

export const restoreFilters = (scope: string, filters: Filters) => {
  activeFilters.set(scope, filters)
}

export const selectFilters = (settings: FilterSettings, filters: Filters) => {
  restoreFilters(settings.scope, filters)
  try {
    const storage = settings.storage === 'session' ? sessionStorage : localStorage
    storage.setItem(`${settings.scope}.filters`, JSON.stringify(filters))
  } catch {
    // Keep this tab's explicit choice even when preference storage fails.
  }
}

export const initializeLimit = () => {
  let savedLimit: string | null = null
  try {
    savedLimit = localStorage.getItem('limit')
  } catch {
    // Storage can be unavailable; the default selection still works.
  }
  activeLimit.value = limitList.find((limit) => String(limit) === savedLimit) ?? 12
}

export const selectLimit = (limit: Limit) => {
  activeLimit.value = limit
  try {
    localStorage.setItem('limit', String(limit))
  } catch {
    // A failed preference write must not revert this tab's choice.
  }
}

export const getActiveSorting = ({ scope, keyMap }: SortSettings): Sorting => {
  let sorting = activeSorting.get(scope)
  if (sorting === undefined) {
    let savedKey: string | null = null
    let savedDir: string | null = null
    try {
      savedKey = localStorage.getItem(`${scope}.sort`)
      savedDir = localStorage.getItem(`${scope}.dir`)
    } catch {
      // Initialize this scope once; later visits retain its active selection.
    }
    sorting = {
      key: savedKey !== null && Object.hasOwn(keyMap, savedKey) ? savedKey : Object.keys(keyMap)[0]!,
      dir: savedDir === 'asc' ? 'asc' : 'desc',
    }
    activeSorting.set(scope, sorting)
  }
  return sorting
}

export const restoreSorting = (scope: string, sorting: Sorting) => {
  activeSorting.set(scope, sorting)
}

export const selectSorting = (scope: string, sorting: Sorting) => {
  restoreSorting(scope, sorting)
  for (const [name, value] of [
    ['sort', sorting.key],
    ['dir', sorting.dir],
  ] as const) {
    try {
      localStorage.setItem(`${scope}.${name}`, value)
    } catch {
      // Keep the active selection even if either preference cannot be written.
    }
  }
}
