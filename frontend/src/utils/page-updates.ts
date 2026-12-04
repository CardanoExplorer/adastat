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

const isAtReadingStart = (state: PageState, offsets?: number[]) => {
  if (!state.rows?.length) {
    return true
  }
  const firstRecord = document.querySelector('main [data-first-record]')
  if (!firstRecord) {
    return
  }
  const checkOffset = (offset: number) => {
    offsets?.push(offset)
    return offset >= 0
  }
  // Express the visual viewport's page position in the same client coordinates as the records.
  const viewport = window.visualViewport
  const root = document.documentElement.getBoundingClientRect()
  const viewportTop = viewport ? root.top + viewport.pageTop : 0
  // The tbody stays at the first row's layout position while individual rows slide.
  const rect = (firstRecord.closest('tbody') ?? firstRecord).getBoundingClientRect()
  if (!checkOffset(rect.top - viewportTop)) {
    return false
  }
  const header =
    firstRecord.closest('[data-table-list]')?.querySelector('[data-table-header]') ??
    firstRecord.parentElement?.querySelector(':scope > [data-feed-heading]') ??
    document.querySelector('#page > header')
  if (header && !checkOffset(rect.top - header.getBoundingClientRect().bottom)) {
    return false
  }
  const firstStrip = firstRecord.closest<HTMLElement>('[data-nft-strip]')
  if (firstStrip) {
    const viewportLeft = viewport ? root.left + viewport.pageLeft : 0
    const isStripAtStart = (strip: HTMLElement, left: number) =>
      checkOffset(left - viewportLeft) && checkOffset(left - (strip.getBoundingClientRect().left + strip.clientLeft))
    if (!isStripAtStart(firstStrip, rect.left)) {
      return false
    }
    for (const strip of document.querySelectorAll<HTMLElement>('main [data-nft-strip]')) {
      if (strip !== firstStrip) {
        const card = strip.querySelector('article')
        if (card && !isStripAtStart(strip, card.getBoundingClientRect().left)) {
          return false
        }
      }
    }
  }
  return true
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

  const viewport = window.visualViewport
  const positionSnapshot = (offsets: number[]) => [
    ...offsets,
    viewport?.pageLeft ?? window.scrollX,
    viewport?.pageTop ?? window.scrollY,
    viewport?.width ?? document.documentElement.clientWidth,
    viewport?.height ?? document.documentElement.clientHeight,
  ]
  let positionOnClose: number[] | 'awaiting-layout' | undefined
  const canReplaceRows = (state: PageState) => {
    if (!canUpdate(state) || positionOnClose === 'awaiting-layout') {
      return false
    }
    if (!positionOnClose) {
      return isAtReadingStart(state) === true
    }
    const offsets: number[] = []
    const atStart = isAtReadingStart(state, offsets)
    if (atStart === undefined) {
      return false
    }
    if (atStart) {
      const position = positionSnapshot(offsets)
      if (position.length === positionOnClose.length && positionOnClose.every((value, i) => value === position[i])) {
        return false
      }
    }
    // Passing an edge also releases the snapshot, so returning to the same start can apply rows.
    positionOnClose = undefined
    return atStart
  }

  let frame: number | undefined
  const checkPosition = () => {
    frame = undefined
    updateTableHeaderOverlap()
    const state = displayedPageState.value
    if (state) {
      applyPendingPageRows(state, () => canReplaceRows(state))
    }
  }
  const schedulePositionCheck = () => {
    // Scroll and resize notifications from every source share one check per frame.
    if (frame === undefined) {
      frame = requestAnimationFrame(checkPosition)
    }
  }
  const stopModal = watch(
    isModalOpen,
    (open) => {
      if (open) {
        pausePageUpdates()
      }
    },
    { flush: 'sync' }
  )
  const resizeObserver = new ResizeObserver(schedulePositionCheck)
  const stopWatch = watch(
    [
      displayedPageState,
      isModalOpen,
      tabVisibleSince,
      isPreparing,
      loadError,
      () => displayedPageState.value?.tab,
      () => displayedPageState.value?.rows,
      () => displayedPageState.value?.errorCode,
    ],
    ([state, open, visibleSince, preparing, error], [previousState, wasOpen, previousVisibleSince]) => {
      if (wasOpen && !open && state && state === previousState) {
        positionOnClose = 'awaiting-layout'
      } else if (state !== previousState || (visibleSince !== undefined && visibleSince !== previousVisibleSince)) {
        positionOnClose = undefined
      }
      if (positionOnClose === 'awaiting-layout' && state && !open && !preparing && !error) {
        // Back can close Vote Details while navigation still owns the scroll lock.
        // Capture the restored layout before the next scroll or resize event.
        const offsets: number[] = []
        positionOnClose = isAtReadingStart(state, offsets) ? positionSnapshot(offsets) : undefined
      }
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
      schedulePositionCheck()
    },
    { flush: 'post' }
  )
  const stopBlocks = onNewBlock((_tip, initialTip) => {
    const state = displayedPageState.value
    if (state && canUpdate(state)) {
      positionOnClose = undefined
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
  window.addEventListener('scroll', schedulePositionCheck, { capture: true, passive: true })
  window.addEventListener('resize', schedulePositionCheck)
  viewport?.addEventListener('scroll', schedulePositionCheck)
  viewport?.addEventListener('resize', schedulePositionCheck)

  return () => {
    stopBlocks()
    stopModal()
    stopWatch()
    resizeObserver.disconnect()
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }
    rootStyle.removeProperty('--table-header-overlap')
    window.removeEventListener('scroll', schedulePositionCheck, true)
    window.removeEventListener('resize', schedulePositionCheck)
    viewport?.removeEventListener('scroll', schedulePositionCheck)
    viewport?.removeEventListener('resize', schedulePositionCheck)
  }
}
