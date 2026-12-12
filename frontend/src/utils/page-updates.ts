import { computed, nextTick, watch } from 'vue'

import { displayedPageState, isPreparing, loadError } from '@/router/navigation'
import { isActive, tabVisibleSince } from '@/utils/activity'
import { committedModalEntry, isModalOpen, isModalOpenFor } from '@/utils/modals'
import { type PageState, type PageVisit, getCurrentPageVisit } from '@/utils/page'
import { onNewBlock } from '@/utils/socket'

export const animateTableRows = computed(
  () => tabVisibleSince.value !== undefined && displayedPageState.value?.animateRows !== false
)

const canUpdate = (state: PageState) =>
  isActive.value && !isModalOpen.value && !isPreparing.value && !loadError.value && displayedPageState.value === state

const isAtReadingStart = (state: PageState) => {
  if (!state.rows?.length) {
    return true
  }
  const firstRecord = document.querySelector('main [data-first-record]')
  if (!firstRecord) {
    return false
  }
  // Express the visual viewport's page position in the same client coordinates as the records.
  const viewport = window.visualViewport
  const root = document.documentElement.getBoundingClientRect()
  const viewportTop = viewport ? root.top + viewport.pageTop : 0
  // The tbody stays at the first row's layout position while individual rows slide.
  const rect = (firstRecord.closest('tbody') ?? firstRecord).getBoundingClientRect()
  if (rect.top < viewportTop) {
    return false
  }
  const header =
    firstRecord.closest('[data-table-list]')?.querySelector('[data-table-header]') ??
    firstRecord.parentElement?.querySelector(':scope > [data-feed-heading]') ??
    document.querySelector('#page > header')
  if (header && rect.top < header.getBoundingClientRect().bottom) {
    return false
  }
  const firstStrip = firstRecord.closest<HTMLElement>('[data-nft-strip]')
  if (firstStrip) {
    const viewportLeft = viewport ? root.left + viewport.pageLeft : 0
    const isStripAtStart = (strip: HTMLElement, left: number) =>
      left >= viewportLeft && left >= strip.getBoundingClientRect().left + strip.clientLeft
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
  let resumeAfterCloseFor: string | undefined
  const canReplaceRows = (state: PageState) => canUpdate(state) && isAtReadingStart(state)
  const refresh = async (visit: PageVisit, source: 'block' | 'initial-tip' | 'modal-close') => {
    const afterClose = resumeAfterCloseFor === visit.id
    const canReplace = () => canReplaceRows(visit.state)
    if (afterClose) {
      resumeAfterCloseFor = undefined
    } else {
      visit.applyPendingRows(canReplace)
    }
    const visibleSince = source === 'initial-tip' ? undefined : tabVisibleSince.value
    await visit.refresh(
      {
        afterModalClose: afterClose,
        canUpdate: () => canUpdate(visit.state),
        canReplaceRows: canReplace,
        animateRows: () => visibleSince !== undefined && visibleSince === tabVisibleSince.value,
        waitForRender,
      },
      source !== 'modal-close'
    )
    if (afterClose && resumeAfterCloseFor !== visit.id) {
      visit.applyPendingRows(canReplace)
    }
  }

  let frame: number | undefined
  const checkPosition = () => {
    frame = undefined
    updateTableHeaderOverlap()
    const visit = getCurrentPageVisit()
    if (visit && resumeAfterCloseFor !== visit.id) {
      visit.applyPendingRows(() => canReplaceRows(visit.state))
    }
  }
  const schedulePositionCheck = () => {
    // Scroll and resize notifications from every source share one check per frame.
    if (frame === undefined) {
      frame = requestAnimationFrame(checkPosition)
    }
  }
  const stopModal = watch(
    committedModalEntry,
    (entry, previous) => {
      if (!entry || entry.pageStateId !== previous?.pageStateId) {
        // Restoring a hidden modal resumes updates as if the user had closed it.
        resumeAfterCloseFor = entry && 'hiddenModal' in entry ? entry.pageStateId : undefined
      } else if (entry.modal && !previous.modal) {
        resumeAfterCloseFor = undefined
        const visit = getCurrentPageVisit()
        if (visit?.id === entry.pageStateId) {
          visit.pauseUpdates()
        }
      } else if (previous.modal && !entry.modal) {
        resumeAfterCloseFor = entry.pageStateId
      }
    },
    { flush: 'sync' }
  )
  const resizeObserver = new ResizeObserver(schedulePositionCheck)
  const stopWatch = watch(
    [
      displayedPageState,
      isModalOpen,
      isActive,
      tabVisibleSince,
      isPreparing,
      loadError,
      () => displayedPageState.value?.tab,
      () => displayedPageState.value?.rows,
      () => displayedPageState.value?.errorCode,
    ],
    () => {
      const visit = getCurrentPageVisit()
      if (visit && resumeAfterCloseFor === visit.id && canUpdate(visit.state)) {
        void refresh(visit, 'modal-close')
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
    const visit = getCurrentPageVisit()
    if (!visit?.hasPageRequest) {
      return
    }
    if (isModalOpenFor(visit.id)) {
      visit.pauseUpdates(true)
    } else if (canUpdate(visit.state)) {
      void refresh(visit, initialTip ? 'initial-tip' : 'block')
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
