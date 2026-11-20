import { computed, ref, shallowRef } from 'vue'

import router from '@/router'
import { captureNavigation, isPreparing, loadError, trackNavigation } from '@/router/navigation'

export type Modal = 'more' | 'search' | 'settings'

// The committed entry can change before its page and modal are ready to display.
export const activeModal = ref<Modal>()
const displayedEntry = shallowRef<{ modal: Modal; position: number }>()
export const isModalOpen = computed(() => activeModal.value !== undefined || displayedEntry.value !== undefined)

export const displayModal = (modal: Modal | undefined, position: number) => {
  displayedEntry.value = modal ? { modal, position } : undefined
}

export const readModal = (value: unknown): Modal | undefined =>
  value === 'more' || value === 'search' || value === 'settings' ? value : undefined

let closingModal = false

export const openModal = (modal: Modal) => {
  if (!isPreparing.value && activeModal.value !== modal) {
    const route = router.currentRoute.value
    const history = router.options.history
    return trackNavigation((operationId) =>
      router.push({
        path: route.path,
        query: route.query,
        hash: route.hash,
        force: true,
        state: {
          pageStateId: history.state.pageStateId,
          modal,
          navigation: { ...captureNavigation('modal', history), operationId },
        },
      })
    )
  }
  return Promise.resolve('cancelled' as const)
}

export const closeModal = () => {
  if (activeModal.value && !closingModal) {
    closingModal = true
    router.back()
  }
}

export const initializeModals = () => {
  const stop = router.afterEach(() => {
    closingModal = false
  })
  return () => {
    stop()
    closingModal = false
    activeModal.value = undefined
    displayedEntry.value = undefined
  }
}

// Frontend load errors suspend modal presentation while retaining its navigation state.
const entry = computed(() => (loadError.value ? undefined : displayedEntry.value))
const modal = computed(() => entry.value?.modal)

export const useModals = () => ({ modal, entry, isModalOpen, openModal, closeModal })
