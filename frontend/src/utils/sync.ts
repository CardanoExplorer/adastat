import { readonly, ref } from 'vue'

const timestamp = ref<number>()

// Receipt time in milliseconds, independent of rendering, navigation, and currency.
export const lastSyncTime = readonly(timestamp)

export const recordSync = () => {
  timestamp.value = Date.now()
}
