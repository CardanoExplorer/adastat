export type TableControlPosition = Readonly<{ key: string; x: number; visibleWidth: number; focused: boolean }>

const tables = new WeakMap<HTMLElement, ReturnType<typeof bindTableScroll>>()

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
    // The scroller's ::after keeps scrollLeft in range while Vue measures the next row moves.
    region.style.setProperty('--table-width', `${row.getBoundingClientRect().width}px`)
    grid.style.gridTemplateColumns = tracks.join(' ')
    strip.style.scrollPaddingLeft = tracks[0] ?? ''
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
