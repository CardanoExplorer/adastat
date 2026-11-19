import { ref } from 'vue'

export const limitList = [12, 24, 48, 96] as const
export type Limit = (typeof limitList)[number]
export const activeLimit = ref<Limit>(12)

export function initializeLimit() {
  let savedLimit: string | null = null
  try {
    savedLimit = localStorage.getItem('limit')
  } catch {
    // Storage can be unavailable; the default selection still works.
  }
  activeLimit.value = limitList.find((limit) => String(limit) === savedLimit) ?? 12
}

export function selectLimit(limit: Limit) {
  activeLimit.value = limit
  try {
    localStorage.setItem('limit', String(limit))
  } catch {
    // A failed preference write must not revert this tab's choice.
  }
}
