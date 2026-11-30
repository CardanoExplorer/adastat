import { computed, nextTick, watch } from 'vue'

import { displayedPageState, isPreparing, loadError } from '@/router/navigation'
import { isActive, tabVisibleSince } from '@/utils/activity'
import { isModalOpen } from '@/utils/modals'
import { type PageState, applyPendingPageRows, pausePageUpdates, refreshPage } from '@/utils/page'
import { onNewBlock } from '@/utils/socket'

export const animateTableRows = computed(
  () => tabVisibleSince.value !== undefined && displayedPageState.value?.animateRows !== false
)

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
  // A sliding row can cross the sticky header while its place in the table stays visible.
  const rect = (firstRecord.closest('tbody') ?? firstRecord).getBoundingClientRect()
  const header = document.querySelector('#page > header')?.getBoundingClientRect()
  const tableHeader = firstRecord
    .closest('[data-table-list]')
    ?.querySelector('[data-table-header]')
    ?.getBoundingClientRect()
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
  const content = firstRecord.closest('[data-table-scroll]') ?? firstRecord
  return content.contains(document.elementFromPoint((left + right) / 2, rect.top))
}

const waitForRender = async (signal: AbortSignal) => {
  await nextTick()
  // A dictionary failure delays dispatch until the page can render again.
  // Superseding the request also releases the wait.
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
}

export const initializePageUpdates = () => {
  const rootStyle = document.documentElement.style
  let appHeader: Element | null = null
  let tableHeaders: Element[] = []
  const updateTableHeaderOverlap = () => {
    let overlap = 0
    if (appHeader && tableHeaders.length) {
      const appBottom = appHeader.getBoundingClientRect().bottom
      for (const header of tableHeaders) {
        const rect = header.getBoundingClientRect()
        if (rect.top <= appBottom) {
          overlap = Math.max(overlap, rect.bottom - appBottom)
        }
      }
    }
    const value = overlap ? `${overlap}px` : ''
    if (rootStyle.getPropertyValue('--table-header-overlap') !== value) {
      rootStyle.setProperty('--table-header-overlap', value)
    }
  }

  let frame: number | undefined
  let checkPendingRows = false
  const checkVisibility = () => {
    frame = undefined
    updateTableHeaderOverlap()
    const state = displayedPageState.value
    if (checkPendingRows && state) {
      applyPendingPageRows(state, () => canReplaceRows(state))
    }
  }
  const queueVisibilityCheck = (checkRows: boolean) => {
    checkPendingRows = checkRows
    if (frame === undefined) {
      frame = requestAnimationFrame(checkVisibility)
    }
  }
  const scheduleVisibilityCheck = () => queueVisibilityCheck(!isModalOpen.value)
  const stopModal = watch(
    isModalOpen,
    (open) => {
      // The scroll lock can move a sticky header. Closing alone must not apply pending rows.
      queueVisibilityCheck(false)
      if (open) {
        pausePageUpdates()
      }
    },
    { flush: 'sync' }
  )
  const resizeObserver = new ResizeObserver(scheduleVisibilityCheck)
  const stopWatch = watch(
    [
      displayedPageState,
      isPreparing,
      loadError,
      tabVisibleSince,
      () => displayedPageState.value?.tab,
      () => displayedPageState.value?.rows,
      () => displayedPageState.value?.errorCode,
    ],
    () => {
      resizeObserver.disconnect()
      appHeader = document.querySelector('#page > header')
      tableHeaders = Array.from(document.querySelectorAll('main [data-table-header]'))
      for (const element of [appHeader, document.querySelector('main'), ...tableHeaders]) {
        if (element) {
          resizeObserver.observe(element)
        }
      }
      // completeNavigation restores the destination's saved scroll before clearing
      // isPreparing. Never measure the temporary layout underneath its overlay.
      scheduleVisibilityCheck()
    },
    { flush: 'post' }
  )
  const stopBlocks = onNewBlock((_tip, initialTip) => {
    const state = displayedPageState.value
    if (state && canUpdate(state)) {
      // A new block can reveal an already accepted portion even if its fresh request fails.
      applyPendingPageRows(state, () => canReplaceRows(state))
      // Animate a live notification only if the reader stayed on the tab until its rows arrived.
      const visibleSince = tabVisibleSince.value
      void refreshPage(state, {
        canUpdate: () => canUpdate(state),
        canReplaceRows: () => canReplaceRows(state),
        animateRows: () => !initialTip && visibleSince !== undefined && visibleSince === tabVisibleSince.value,
        waitForRender,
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
    rootStyle.removeProperty('--table-header-overlap')
    window.removeEventListener('scroll', scheduleVisibilityCheck, true)
    window.removeEventListener('resize', scheduleVisibilityCheck)
  }
}
