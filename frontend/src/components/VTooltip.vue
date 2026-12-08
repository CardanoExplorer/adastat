<template>
  <!-- The copy button follows the link in the tab order and sits outside the anchor. -->
  <Teleport v-if="'showPopover' in target" :to="trigger.parentElement!">
    <div
      ref="panel"
      popover="auto"
      :role="copy ? 'dialog' : 'tooltip'"
      :aria-label="copy ? text : undefined"
      class="fixed inset-auto m-0 w-max max-w-full overflow-visible bg-transparent py-1 text-slate-950 dark:text-slate-100"
      @toggle="onToggle"
      @pointerleave="onPointerLeave"
      @focusout="onFocusOut"
      @keydown.esc.stop.prevent="dismiss">
      <div
        class="flex max-w-72 items-center gap-1 rounded-md bg-sky-200 px-2.5 py-1.5 font-sans text-xs font-normal shadow-sm dark:bg-sky-800">
        <span class="min-w-0 wrap-anywhere whitespace-normal">{{ text }}</span>
        <CopyToClipboard
          v-if="copy"
          :text="copy"
          :aria-description="copy"
          class="size-6 p-1 text-blue-600 dark:text-cyan-300" />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef, watchPostEffect } from 'vue'

import CopyToClipboard from '@/components/CopyToClipboard.vue'

const { target, text, copy } = defineProps<{ target: HTMLElement; text: string; copy?: string }>()
const emit = defineEmits<{ toggle: [open: boolean] }>()
const panel = useTemplateRef('panel')
const trigger = computed(() => target.closest<HTMLElement>('a[href], button') ?? target)
let hoverTimer: number | undefined
let hovering = false

const hide = () => {
  clearTimeout(hoverTimer)
  panel.value?.hidePopover()
}

const place = () => {
  const popup = panel.value!
  const rect = target.getBoundingClientRect()
  const { clientWidth, clientHeight } = document.documentElement
  if (rect.bottom <= 0 || rect.top >= clientHeight || rect.right <= 0 || rect.left >= clientWidth) {
    hide()
    return
  }
  const left = rect.left + (rect.width - popup.offsetWidth) / 2
  const above = rect.top - popup.offsetHeight
  popup.style.left = Math.max(0, Math.min(left, clientWidth - popup.offsetWidth)) + 'px'
  popup.style.top = Math.max(0, above >= 0 ? above : Math.min(rect.bottom, clientHeight - popup.offsetHeight)) + 'px'
}

const show = () => {
  clearTimeout(hoverTimer)
  const popup = panel.value!
  if (!popup.matches(':popover-open')) {
    popup.showPopover({ source: trigger.value })
    place()
  }
}

const onHover = (event: PointerEvent) => {
  if (event.pointerType !== 'touch' && !hovering) {
    hovering = true
    hoverTimer = window.setTimeout(show, 200)
  }
}
const inside = (element: HTMLElement, next: EventTarget | null) =>
  next instanceof Node && (element.contains(next) || panel.value!.contains(next))

const onPointerLeave = (event: PointerEvent) => {
  hovering = false
  clearTimeout(hoverTimer)
  if (
    !inside(target, event.relatedTarget) &&
    !trigger.value.matches(':focus-visible') &&
    !panel.value!.querySelector(':focus-visible')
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

const onToggle = (event: ToggleEvent) => {
  const open = event.newState === 'open'
  if (open) {
    document.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
  } else {
    stopPositioning()
  }
  emit('toggle', open)
}
const stopPositioning = () => {
  document.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
}

watchPostEffect((onCleanup) => {
  if (!panel.value) {
    return
  }
  const controller = new AbortController()
  const options = { signal: controller.signal }
  target.addEventListener('pointerenter', onHover, options)
  target.addEventListener('pointermove', onHover, options)
  target.addEventListener('pointerleave', onPointerLeave, options)
  trigger.value.addEventListener('pointerdown', onPointerDown, options)
  trigger.value.addEventListener('click', hide, options)
  trigger.value.addEventListener('focus', onFocus, options)
  trigger.value.addEventListener('blur', onFocusOut, options)
  onFocus()
  onCleanup(() => {
    controller.abort()
    clearTimeout(hoverTimer)
  })
})

onBeforeUnmount(() => {
  stopPositioning()
  emit('toggle', false)
})
</script>
