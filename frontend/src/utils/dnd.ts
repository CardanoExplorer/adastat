import { type Ref, nextTick, onUnmounted, shallowRef, watch } from 'vue'

type Options<Id extends string> = {
  scrollContainer: Ref<HTMLElement | null>
  ids: () => readonly Id[]
  pinnedFirst?: boolean
  onReorder: (from: Id, to: Id) => void
  reveal: (element: HTMLElement) => void
}

export const horizontalRevealOffset = (bounds: Pick<DOMRect, 'left' | 'right'>, left: number, right: number) =>
  left < bounds.left ? left - bounds.left : Math.max(0, right - bounds.right)

export const useDragAndDrop = <Id extends string>({
  scrollContainer,
  ids,
  pinnedFirst,
  onReorder,
  reveal,
}: Options<Id>) => {
  const drag = shallowRef<{ from: Id; to: Id }>()
  const expandedHandle = shallowRef<{ id: Id; element: HTMLElement }>()
  const dropZones = new Map<Id, HTMLElement>()
  let handle: HTMLElement | undefined, ghost: HTMLElement | undefined, pointerId: number | undefined
  let frame: number | undefined
  let ghostHeight = 0
  let x = 0,
    y = 0,
    offsetX = 0,
    offsetY = 0

  const registerDropZone = (id: Id, element: HTMLElement | null) => {
    if (element) {
      dropZones.set(id, element)
    } else {
      dropZones.delete(id)
    }
  }

  const collapseHandle = () => {
    expandedHandle.value = undefined
    window.removeEventListener('pointerdown', dismissHandle, true)
  }

  const dismissHandle = (event: PointerEvent) => {
    if (expandedHandle.value && !event.composedPath().includes(expandedHandle.value.element)) {
      collapseHandle()
    }
  }

  const reorder = async (from: Id, to: Id, button: HTMLElement | undefined, restoreFocus = false) => {
    onReorder(from, to)
    await nextTick()
    if (restoreFocus && button?.isConnected && document.activeElement !== button) {
      button.focus({ preventScroll: true })
    } else {
      const element = button?.isConnected ? button : dropZones.get(from)
      if (element) {
        reveal(element)
      }
    }
  }

  const endDrag = (commit = false) => {
    const selection = drag.value
    drag.value = undefined
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }
    frame = undefined
    ghost?.remove()
    ghost = undefined
    const capturedPointer = pointerId,
      capturedHandle = handle
    pointerId = undefined
    handle = undefined
    if (capturedPointer !== undefined && capturedHandle?.hasPointerCapture(capturedPointer)) {
      capturedHandle.releasePointerCapture(capturedPointer)
    }
    window.removeEventListener('blur', cancelDrag)
    window.removeEventListener('keydown', cancelWithEscape)
    if (commit && selection && selection.from !== selection.to) {
      void reorder(selection.from, selection.to, capturedHandle)
    }
  }

  const cancelDrag = () => {
    endDrag()
    collapseHandle()
  }
  const cancelWithEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      cancelDrag()
    }
  }

  const updateTarget = () => {
    const selection = drag.value,
      container = scrollContainer.value
    if (selection && container) {
      const order = ids(),
        from = order.indexOf(selection.from),
        bounds = container.getBoundingClientRect()
      let target = from
      if (x >= bounds.left && x <= bounds.right) {
        const first = order[0]
        const pinnedRight =
          pinnedFirst && first !== undefined ? dropZones.get(first)?.getBoundingClientRect().right : undefined
        order.forEach((id, index) => {
          const rect = dropZones.get(id)?.getBoundingClientRect()
          if (
            rect &&
            // Scrolled columns underneath the pinned header cannot be drop targets.
            (index === 0 || pinnedRight === undefined || (x > pinnedRight && rect.right > pinnedRight)) &&
            y + ghostHeight >= rect.top &&
            y <= rect.bottom &&
            ((index < from && x < rect.left + rect.width / 2) || (index > from && x > rect.left + rect.width / 2))
          ) {
            target = index < from ? Math.min(target, index) : Math.max(target, index)
          }
        })
      }
      const to = order[target]
      if (to !== undefined && to !== selection.to) {
        drag.value = { from: selection.from, to }
      }
    }
  }

  const autoScroll = () => {
    const container = scrollContainer.value
    if (!container || container.closest('[inert]')) {
      cancelDrag()
      return
    }
    // Pinch zoom can put the strip's layout edges outside the visible viewport.
    const bounds = container.getBoundingClientRect(),
      viewport = window.visualViewport,
      viewportLeft = viewport?.offsetLeft ?? 0,
      left = Math.max(bounds.left, viewportLeft),
      right = Math.min(bounds.right, viewportLeft + (viewport?.width ?? window.innerWidth)),
      edge = Math.min(60, (right - left) / 3)
    if (edge > 0 && y + ghostHeight >= bounds.top && y <= bounds.bottom) {
      if (x < left + edge) {
        container.scrollLeft -= 8 * Math.min(1, (left + edge - x) / edge)
      } else if (x > right - edge) {
        container.scrollLeft += 8 * Math.min(1, (x - right + edge) / edge)
      }
    }
    updateTarget()
    frame = requestAnimationFrame(autoScroll)
  }

  const onPointerDown = (id: Id, event: PointerEvent) => {
    const source = dropZones.get(id)
    if (event.isPrimary && event.button === 0 && source && !drag.value) {
      event.preventDefault()
      handle = event.currentTarget as HTMLElement
      if (event.pointerType === 'touch') {
        expandedHandle.value = { id, element: handle }
        window.addEventListener('pointerdown', dismissHandle, true)
      } else {
        collapseHandle()
      }
      pointerId = event.pointerId
      handle.setPointerCapture(pointerId)
      const rect = source.getBoundingClientRect()
      ghostHeight = rect.height
      x = event.clientX
      y = event.clientY
      offsetX = x - rect.left
      offsetY = y - rect.top
      const content = source.cloneNode(true) as HTMLElement,
        handleButton = handle.cloneNode(true) as HTMLElement
      handleButton.setAttribute('data-expanded', '')
      Object.assign(handleButton.style, {
        display: 'block',
        opacity: '50%',
        cursor: 'grabbing',
      })
      ghost = document.createElement('div')
      ghost.append(content, handleButton)
      ghost.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'))
      ghost.setAttribute('aria-hidden', 'true')
      ghost.inert = true
      ghost.className =
        'pointer-events-none fixed z-90 rounded-md bg-blue-100/50 motion-safe:rotate-1 dark:bg-gray-700/50 [&>:first-child]:h-full [&>:first-child]:rounded-[inherit]'
      Object.assign(ghost.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      })
      document.body.appendChild(ghost)
      drag.value = { from: id, to: id }
      window.addEventListener('blur', cancelDrag)
      window.addEventListener('keydown', cancelWithEscape)
      frame = requestAnimationFrame(autoScroll)
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId === pointerId && ghost) {
      x = event.clientX
      y = event.clientY
      ghost.style.left = `${x - offsetX}px`
      ghost.style.top = `${y - offsetY}px`
      updateTarget()
    }
  }

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      onPointerMove(event)
      if (scrollContainer.value?.closest('[inert]')) {
        cancelDrag()
      } else {
        endDrag(true)
      }
    }
  }

  const cancelPointer = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      cancelDrag()
    }
  }

  const onKeydown = async (id: Id, event: KeyboardEvent) => {
    if (
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !drag.value
    ) {
      event.preventDefault()
      const order = ids(),
        index = order.indexOf(id),
        target = order[index + (event.key === 'ArrowLeft' ? -1 : 1)]
      if (target !== undefined) {
        await reorder(id, target, event.currentTarget as HTMLElement, true)
      }
    }
  }

  const getDragHandleProps = (id: Id) => ({
    'data-expanded': expandedHandle.value?.id === id ? '' : undefined,
    // Keep pointer capture on the original handle while only the copy's grip is visible.
    style: {
      cursor: drag.value?.from === id ? 'grabbing' : undefined,
      opacity: drag.value?.from === id ? 0 : undefined,
    },
    onPointerdown: (event: PointerEvent) => onPointerDown(id, event),
    onPointermove: onPointerMove,
    onPointerup: onPointerUp,
    onPointercancel: cancelPointer,
    onLostpointercapture: cancelPointer,
    onKeydown: (event: KeyboardEvent) => onKeydown(id, event),
    onFocus: (event: FocusEvent) => reveal(event.currentTarget as HTMLElement),
  })

  const getDropZoneClass = (id: Id) => {
    const selection = drag.value
    if (selection?.from === id) {
      return '*:opacity-20'
    }
    if (selection?.to === id) {
      return [
        'after:absolute after:inset-y-2 after:z-5 after:w-0.5 after:rounded after:bg-blue-400 dark:after:bg-sky-400',
        ids().indexOf(id) < ids().indexOf(selection.from) ? 'after:left-0' : 'after:right-0',
      ]
    }
  }

  watch(
    ids,
    (order) => {
      if (drag.value) {
        cancelDrag()
      } else if (expandedHandle.value && (order.length < 2 || !order.includes(expandedHandle.value.id))) {
        collapseHandle()
      }
    },
    { flush: 'sync' }
  )
  onUnmounted(() => {
    cancelDrag()
    dropZones.clear()
  })

  return { registerDropZone, getDragHandleProps, getDropZoneClass }
}
