import { horizontalRevealOffset } from '@/utils/dnd'

export type TableControlPosition = Readonly<{ key: string; x: number; visibleWidth: number; focused: boolean }>

const tables = new WeakMap<HTMLElement, ReturnType<typeof bindTableScroll>>()

const columnOffset = (index: number) => `--table-column-${index}-x`
export const columnMoveStyle = (index: number) => ({ translate: `var(${columnOffset(index)})` })

export const displayedTable = () => {
  const region = document.querySelector<HTMLElement>('main [data-table-scroll]')
  return region ? tables.get(region) : undefined
}

export const bindTableScroll = (
  region: HTMLElement,
  strip: HTMLElement,
  grid: HTMLElement,
  row: HTMLTableRowElement,
  getSortKey: () => string | undefined
) => {
  const listeners = new AbortController()
  const pendingScroll = new WeakMap<HTMLElement, number>()
  const setLeft = (element: HTMLElement, left: number) => {
    if (element.scrollLeft !== left) {
      element.scrollLeft = left
      pendingScroll.set(element, element.scrollLeft)
    }
  }
  const scrollTo = (left: number) => {
    setLeft(region, left)
    setLeft(strip, region.scrollLeft)
  }
  const sync = (source: HTMLElement, other: HTMLElement) => {
    const left = source.scrollLeft,
      expected = pendingScroll.get(source)
    pendingScroll.delete(source)
    // An event from our own write can arrive after the user has scrolled again.
    if (left !== expected) {
      setLeft(other, left)
    }
  }
  const options = { passive: true, signal: listeners.signal }
  region.addEventListener('scroll', () => sync(region, strip), options)
  strip.addEventListener('scroll', () => sync(strip, region), options)

  const findControl = (key: string) => strip.querySelector<HTMLElement>(`[data-table-control="${CSS.escape(key)}"]`)
  const visibleBounds = (control: HTMLElement) => {
    const bounds = strip.getBoundingClientRect(),
      pinned = grid.firstElementChild,
      viewport = window.visualViewport,
      left = viewport?.offsetLeft ?? 0
    return {
      left: Math.max(left, bounds.left, pinned && !pinned.contains(control) ? pinned.getBoundingClientRect().right : 0),
      right: Math.min(bounds.right, left + (viewport?.width ?? window.innerWidth)),
    }
  }
  const visiblePosition = (control: Element | null): TableControlPosition | undefined => {
    if (control instanceof HTMLElement && control.dataset.tableControl && strip.contains(control)) {
      const rect = control.getBoundingClientRect(),
        bounds = visibleBounds(control),
        visibleWidth = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left)
      if (visibleWidth > 0) {
        return {
          key: control.dataset.tableControl,
          x: rect.left + rect.width / 2,
          visibleWidth,
          focused: control === document.activeElement,
        }
      }
    }
  }
  const captureControl = (sortKey = getSortKey()) =>
    visiblePosition(document.activeElement) ?? (sortKey ? visiblePosition(findControl(`sort-${sortKey}`)) : undefined)

  const layout = (position?: TableControlPosition) => {
    const tracks = Array.from(row.cells, (cell) => `${cell.getBoundingClientRect().width}px`)
    const pinnedWidth = tracks[0] ?? ''
    // The scroller's ::after keeps scrollLeft in range while Vue measures the next row moves.
    region.style.setProperty('--table-width', `${row.getBoundingClientRect().width}px`)
    region.style.setProperty('--table-pinned-width', pinnedWidth)
    grid.style.gridTemplateColumns = tracks.join(' ')
    strip.style.scrollPaddingLeft = pinnedWidth
    strip.style.marginBottom = `${region.offsetHeight - region.clientHeight}px`
    setLeft(strip, region.scrollLeft)
    if (position) {
      const control = findControl(position.key)
      if (control && !grid.firstElementChild?.contains(control)) {
        const rect = control.getBoundingClientRect(),
          bounds = visibleBounds(control)
        // A wider pinned column can cover the old position. Keep the previously visible part in reach.
        const visibleWidth = Math.min(position.visibleWidth, rect.width, bounds.right - bounds.left)
        if (visibleWidth > 0) {
          const minLeft = bounds.left - (rect.width - visibleWidth),
            maxLeft = bounds.right - visibleWidth
          const left = Math.max(minLeft, Math.min(position.x - rect.width / 2, maxLeft))
          scrollTo(region.scrollLeft + rect.left - left)
        }
      }
    }
  }
  const observer = new ResizeObserver(() => layout(captureControl()))
  const observeColumns = () => {
    observer.disconnect()
    for (const cell of row.cells) {
      observer.observe(cell, { box: 'border-box' })
    }
    observer.observe(region, { box: 'border-box' })
  }

  const table = {
    region,
    scrollTo,
    captureControl,
    layout,
    observeColumns,
    captureColumnMove() {
      const list = region.parentElement!
      const positions = new Map(Array.from(grid.children, (header) => [header, header.getBoundingClientRect().left]))
      // An interrupted move starts at its current visual position.
      list.removeAttribute('data-moving-columns')
      return () => {
        const offsets = Array.from(grid.children, (header) => {
          const left = header.getBoundingClientRect().left
          return (positions.get(header) ?? left) - left
        })
        // One animation on the list keeps even newly arrived rows aligned with their headers.
        offsets.forEach((distance, index) =>
          list.style.setProperty(columnOffset(index), `calc(${distance}px * var(--table-column-progress))`)
        )
        list.setAttribute('data-moving-columns', '')
        const finish = () => {
          if (!list.getAnimations().length) {
            list.removeAttribute('data-moving-columns')
            offsets.forEach((_, index) => list.style.removeProperty(columnOffset(index)))
          }
        }
        const [move] = list.getAnimations()
        if (move) {
          void move.finished.then(finish, finish)
        } else {
          finish()
        }
      }
    },
    revealControl(control: HTMLElement) {
      if (!grid.firstElementChild?.contains(control)) {
        const bounds = visibleBounds(control),
          rect = control.getBoundingClientRect()
        const delta = horizontalRevealOffset(bounds, rect.left, rect.right)
        if (delta) {
          scrollTo(region.scrollLeft + delta)
        }
      }
    },
    afterUpdate(position?: TableControlPosition) {
      layout(position)
      if (position?.focused && !findControl(position.key) && document.activeElement === document.body) {
        strip.focus({ preventScroll: true })
      }
    },
    focusControl(key: string) {
      if (document.activeElement === document.body && !strip.closest('[inert]')) {
        findControl(key)?.focus({ preventScroll: true })
      }
    },
    stop() {
      observer.disconnect()
      listeners.abort()
      tables.delete(region)
    },
  }
  tables.set(region, table)
  layout()
  observeColumns()
  return table
}
