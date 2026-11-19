import { ref } from 'vue'

export const limitList = [12, 24, 48, 96] as const
export type Limit = (typeof limitList)[number]
export const activeLimit = ref<Limit>(12)

export type SortDir = 'asc' | 'desc'
export type Sorting = { key: string; dir: SortDir }
export type SortSettings = { scope: string; keyMap: Record<string, string> }
const activeSorting = new Map<string, Sorting>()

export type Filters = Record<string, string>
export type FilterSettings = { scope: string; options: Record<string, readonly string[]> }
const activeFilters = new Map<string, Filters>()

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
      saved = JSON.parse(localStorage.getItem(`${settings.scope}.filters`) ?? 'null')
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

export const selectFilters = (scope: string, filters: Filters) => {
  restoreFilters(scope, filters)
  try {
    localStorage.setItem(`${scope}.filters`, JSON.stringify(filters))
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
