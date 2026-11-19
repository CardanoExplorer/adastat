import { nextTick, watch } from 'vue'

import { displayedPageState, isPreparing, loadError } from '@/router/navigation'
import { isActive } from '@/utils/activity'
import { isModalOpen } from '@/utils/modals'
import { type PageState, applyPendingPageRows, pausePageUpdates, refreshPage } from '@/utils/page'
import { onNewBlock } from '@/utils/socket'

const canUpdate = (state: PageState) =>
  isActive.value && !isModalOpen.value && !isPreparing.value && !loadError.value && displayedPageState.value === state

const canReplaceRows = (state: PageState) => {
  if (!canUpdate(state)) {
    return false
  }
  if (!state.rows?.length) {
    return true
  }
  const firstRecord = document.querySelector('main [data-first-record]')
  if (!firstRecord) {
    return false
  }
  const rect = firstRecord.getBoundingClientRect()
  const header = document.querySelector('#page > header')?.getBoundingClientRect()
  const tableHeader = firstRecord.closest('table')?.querySelector('[data-table-header]')?.getBoundingClientRect()
  const top = Math.max(0, header?.bottom ?? 0, tableHeader?.bottom ?? 0)
  if (
    rect.height <= 0 ||
    rect.top < top ||
    rect.top >= window.innerHeight ||
    rect.right <= 0 ||
    rect.left >= window.innerWidth
  ) {
    return false
  }
  // Viewport coordinates alone also count rows covered by the fixed mobile menu.
  // Sample the top edge within the horizontally visible part of the record.
  const left = Math.max(0, rect.left),
    right = Math.min(window.innerWidth, rect.right)
  return firstRecord.contains(document.elementFromPoint((left + right) / 2, rect.top))
}

const beforeRows = async (state: PageState, signal: AbortSignal) => {
  await nextTick()
  // Language preparation and even a failed dictionary retain this recovery cycle.
  // Required rows start once the normal page can render, or lose ownership on abort.
  if (!signal.aborted && (isPreparing.value || loadError.value)) {
    await new Promise<void>((resolve) => {
      const finish = () => {
        stop()
        signal.removeEventListener('abort', finish)
        resolve()
      }
      const stop = watch([isPreparing, loadError], () => {
        if (!isPreparing.value && !loadError.value) {
          finish()
        }
      })
      signal.addEventListener('abort', finish, { once: true })
    })
  }
  await nextTick()
  return !signal.aborted && canUpdate(state)
}

export const initializePageUpdates = () => {
  let frame: number | undefined
  const applyPending = () => {
    frame = undefined
    const state = displayedPageState.value
    if (state) {
      applyPendingPageRows(state, () => canReplaceRows(state))
    }
  }
  const scheduleVisibilityCheck = () => {
    if (!isModalOpen.value && frame === undefined) {
      frame = requestAnimationFrame(applyPending)
    }
  }
  const stopModal = watch(
    isModalOpen,
    (open) => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
        frame = undefined
      }
      if (open) {
        pausePageUpdates()
      }
      // Closing alone neither requests data nor applies a previously pending portion.
    },
    { flush: 'sync' }
  )
  const resizeObserver = new ResizeObserver(scheduleVisibilityCheck)
  const stopWatch = watch(
    [
      displayedPageState,
      isPreparing,
      loadError,
      () => displayedPageState.value?.rows,
      () => displayedPageState.value?.errorCode,
    ],
    () => {
      resizeObserver.disconnect()
      for (const element of document.querySelectorAll('#page > header, main, main [data-table-header]')) {
        resizeObserver.observe(element)
      }
      // completeNavigation restores the destination's saved scroll before clearing
      // isPreparing. Never measure the temporary layout underneath its overlay.
      scheduleVisibilityCheck()
    },
    { flush: 'post' }
  )
  const stopBlocks = onNewBlock(() => {
    const state = displayedPageState.value
    if (state && canUpdate(state)) {
      // A new block can reveal an already accepted portion even if its fresh request fails.
      applyPendingPageRows(state, () => canReplaceRows(state))
      void refreshPage(state, {
        canReplaceRows: () => canReplaceRows(state),
        beforeRows: (signal) => beforeRows(state, signal),
      })
    }
  })
  window.addEventListener('scroll', scheduleVisibilityCheck, { capture: true, passive: true })
  window.addEventListener('resize', scheduleVisibilityCheck)

  return () => {
    stopBlocks()
    stopModal()
    stopWatch()
    resizeObserver.disconnect()
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }
    window.removeEventListener('scroll', scheduleVisibilityCheck, true)
    window.removeEventListener('resize', scheduleVisibilityCheck)
  }
}
