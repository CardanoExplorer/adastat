<template>
  <Teleport v-if="open" :to="trigger.parentElement!">
    <div
      ref="panel"
      popover="auto"
      :role="copy ? 'dialog' : 'tooltip'"
      :aria-label="copy ? text : undefined"
      class="fixed inset-auto m-0 w-max max-w-full [justify-self:anchor-center] overflow-visible bg-transparent py-1 text-slate-950 [position-area:top] [position-try-fallbacks:flip-block] dark:text-slate-100"
      @beforetoggle="onBeforeToggle"
      @pointerleave="onPointerLeave"
      @focusout="onFocusOut"
      @keydown.esc.stop.prevent="dismiss">
      <div
        class="flex max-w-72 items-center gap-1 rounded-md bg-sky-200 px-2.5 py-1.5 font-sans text-xs font-normal shadow-sm dark:bg-sky-800">
        <span class="min-w-0 wrap-anywhere whitespace-normal">
          <slot>{{ text }}</slot>
        </span>
        <CopyToClipboard
          v-if="copy"
          :text="copy"
          :aria-description="copy"
          class="size-6 p-1 text-blue-600 dark:text-cyan-300" />
      </div>
    </div>
  </Teleport>
</template>

<script lang="ts">
export const supportsPopover = 'showPopover' in HTMLElement.prototype
const supportsAnchorPosition = CSS.supports('position-area: top')
</script>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch, watchPostEffect } from 'vue'

import CopyToClipboard from '@/components/CopyToClipboard.vue'

const { target, text, copy } = defineProps<{
  target: HTMLElement
  text: string
  copy?: string
}>()
const emit = defineEmits<{ toggle: [open: boolean] }>()
const panel = useTemplateRef('panel')
const trigger = computed(() => target.closest<HTMLElement>('a[href], button') ?? target)
const open = ref(false)
let hoverTimer: number | undefined
let hovering = false

const hide = () => {
  clearTimeout(hoverTimer)
  open.value = false
}

const show = () => {
  clearTimeout(hoverTimer)
  open.value = true
}

const onClick = (event: PointerEvent) => {
  // Keep the native popover toggle from closing a hovered tooltip.
  event.preventDefault()
  if (event.pointerType !== 'mouse') {
    show()
  }
}

const onHover = (event: PointerEvent) => {
  if (event.pointerType !== 'touch' && !hovering) {
    hovering = true
    hoverTimer = window.setTimeout(show, 200)
  }
}
const inside = (element: HTMLElement, next: EventTarget | null) =>
  next instanceof Node && (element.contains(next) || panel.value?.contains(next))

const onPointerLeave = (event: PointerEvent) => {
  hovering = false
  clearTimeout(hoverTimer)
  if (
    event.pointerType !== 'touch' &&
    !inside(target, event.relatedTarget) &&
    !trigger.value.matches(':focus-visible') &&
    !panel.value?.querySelector(':focus-visible')
  ) {
    hide()
  }
}
const onPointerDown = (event: PointerEvent) => {
  if (event.pointerType === 'touch') {
    hovering = false
    hide()
  }
}
const onFocus = () => {
  if (trigger.value.matches(':focus-visible')) {
    show()
  }
}
const onFocusOut = (event: FocusEvent) => {
  if (!inside(trigger.value, event.relatedTarget)) {
    hide()
  }
}
const dismiss = () => {
  trigger.value.focus({ preventScroll: true })
  hide()
}

const onBeforeToggle = (event: ToggleEvent) => {
  if (event.newState === 'closed') {
    hide()
  }
}

const showAt = (popup: HTMLElement, anchor: HTMLElement) => {
  // Browsers that ignore the source option cannot use the implicit CSS anchor.
  let acceptsSource = false
  popup.showPopover({
    get source() {
      acceptsSource = true
      return anchor
    },
  })
  if (supportsAnchorPosition && acceptsSource) {
    return
  }

  popup.style.positionArea = 'none'
  let frame: number
  const place = () => {
    const { left, top, bottom, width } = anchor.getBoundingClientRect()
    const { clientWidth, clientHeight } = document.documentElement
    const { offsetWidth, offsetHeight } = popup
    const x = left + (width - offsetWidth) / 2
    const above = top - offsetHeight
    popup.style.left = Math.max(0, Math.min(x, clientWidth - offsetWidth)) + 'px'
    popup.style.top = Math.max(0, above >= 0 ? above : Math.min(bottom, clientHeight - offsetHeight)) + 'px'
    frame = requestAnimationFrame(place)
  }
  place()
  return () => cancelAnimationFrame(frame)
}

watch(
  panel,
  (popup, _, onCleanup) => {
    if (!popup) {
      return
    }

    const button = target instanceof HTMLButtonElement ? target : undefined
    if (button) {
      button.popoverTargetElement = popup
    }
    const stopPositioning = showAt(popup, target)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) {
        hide()
      }
    })
    observer.observe(target)
    emit('toggle', true)
    onCleanup(() => {
      observer.disconnect()
      stopPositioning?.()
      if (button) {
        button.popoverTargetElement = null
      }
      emit('toggle', false)
    })
  },
  { flush: 'post' }
)

watchPostEffect((onCleanup) => {
  if (!supportsPopover) {
    return
  }
  const controller = new AbortController()
  const options = { signal: controller.signal }
  target.addEventListener('pointerenter', onHover, options)
  target.addEventListener('pointermove', onHover, options)
  target.addEventListener('pointerleave', onPointerLeave, options)
  if (trigger.value instanceof HTMLAnchorElement) {
    trigger.value.addEventListener('pointerdown', onPointerDown, options)
    trigger.value.addEventListener('click', hide, options)
  } else {
    trigger.value.addEventListener('click', onClick, options)
  }
  trigger.value.addEventListener('focus', onFocus, options)
  trigger.value.addEventListener('blur', onFocusOut, options)
  onFocus()
  onCleanup(() => {
    controller.abort()
    hovering = false
    hide()
  })
})
</script>
