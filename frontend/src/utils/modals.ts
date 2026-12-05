import { type Ref, computed, onBeforeUnmount, onMounted, onUnmounted, shallowRef, watchPostEffect } from 'vue'

import router from '@/router'
import { captureNavigation, displayedPageStateId, isPreparing, loadError, trackNavigation } from '@/router/navigation'
import type { VoteResult, VoteSelection } from '@/utils/votes'

export type Modal = 'more' | 'search' | 'settings' | 'vote_details'

// The committed entry can change before its page and modal are ready to display.
export const committedModalEntry = shallowRef<{ pageStateId: string; modal?: Modal }>()
const activeModal = computed(() => committedModalEntry.value?.modal)
const displayedEntry = shallowRef<{ pageStateId: string; modal: Modal; position: number; vote?: VoteResult }>()
export const isModalOpen = computed(() => activeModal.value !== undefined || displayedEntry.value !== undefined)

export const isModalOpenFor = (pageStateId: string) =>
  (committedModalEntry.value?.pageStateId === pageStateId && committedModalEntry.value.modal !== undefined) ||
  displayedEntry.value?.pageStateId === pageStateId

export const displayModal = (pageStateId: string, modal: Modal | undefined, position: number, vote?: VoteResult) => {
  displayedEntry.value = modal ? { pageStateId, modal, position, vote } : undefined
}

export const readModal = (value: unknown): Modal | undefined =>
  value === 'more' || value === 'search' || value === 'settings' || value === 'vote_details' ? value : undefined

let closingModal = false

export const openModal = (modal: Modal, vote?: VoteSelection) => {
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
          navigation: { ...captureNavigation('modal', history), operationId, vote },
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
    committedModalEntry.value = undefined
    displayedEntry.value = undefined
  }
}

// Frontend load errors suspend modal presentation while retaining its navigation state.
const entry = computed(() => (loadError.value ? undefined : displayedEntry.value))
const modal = computed(() => entry.value?.modal)

export const useModals = () => ({ modal, entry, isModalOpen, openModal, closeModal })

export const useModalPanel = (panel: Readonly<Ref<HTMLElement | null>>, focus: () => void, triggerSelector: string) => {
  const pageStateId = displayedPageStateId.value
  let focused = false
  watchPostEffect(() => {
    if (!focused && !isPreparing.value && panel.value) {
      focused = true
      focus()
    }
  })

  const handleKeydown = (event: KeyboardEvent) => {
    if (isPreparing.value || event.defaultPrevented || event.isComposing) {
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      closeModal()
    } else if (event.key === 'Tab' && panel.value) {
      const controls = Array.from(
        panel.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea')
      ).filter((element) => element.getClientRects().length)
      const first = controls[0],
        last = controls[controls.length - 1]
      const outside = !panel.value.contains(document.activeElement)
      if (event.shiftKey && (outside || document.activeElement === first || document.activeElement === panel.value)) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault()
        first?.focus()
      }
    }
  }
  onMounted(() => document.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleKeydown)
    if (panel.value) {
      // Closing content can still be painted while focus returns to its trigger.
      panel.value.inert = true
      panel.value.setAttribute('aria-hidden', 'true')
    }
  })
  onUnmounted(() => {
    if (!modal.value && !isPreparing.value && displayedPageStateId.value === pageStateId) {
      Array.from(document.querySelectorAll<HTMLElement>(triggerSelector))
        .find((element) => element.getClientRects().length)
        ?.focus({ preventScroll: true })
    }
  })
}
