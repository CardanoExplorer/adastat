<template>
  <component
    :is="as"
    ref="target"
    :type="as === 'button' ? 'button' : undefined"
    :title="open ? undefined : title"
    :aria-haspopup="hasDialog ? 'dialog' : undefined"
    :aria-expanded="hasDialog ? open : undefined">
    <slot />
    <Teleport v-if="open" :to="table ?? page ?? 'body'">
      <div
        ref="panel"
        :role="copy ? 'dialog' : 'tooltip'"
        :aria-label="copy && text ? text : undefined"
        :class="table ? 'z-4' : page ? 'z-50' : 'z-80'"
        class="fixed inset-auto w-max max-w-full [justify-self:anchor-center] py-1 text-slate-950 [position-anchor:--tooltip] dark:text-slate-100"
        @pointerleave="onPointerLeave"
        @focusout="onFocusOut"
        @keydown.tab="leavePanel">
        <div
          class="flex max-w-72 items-center gap-1 rounded-md bg-sky-200 px-2.5 py-1.5 font-sans text-xs font-normal shadow-sm dark:bg-sky-800">
          <span class="min-w-0 wrap-anywhere whitespace-normal">
            <slot name="content">{{ text }}</slot>
          </span>
          <CopyToClipboard
            v-if="copy"
            :text="copy"
            :aria-description="copy"
            class="size-6 p-1 text-blue-600 dark:text-cyan-300" />
        </div>
      </div>
    </Teleport>
  </component>
</template>

<script lang="ts">
const supportsAnchorPosition = CSS.supports('position-area: top')
let closeActive: (() => void) | undefined
</script>

<script setup lang="ts">
import { computed, ref, useSlots, useTemplateRef, watch, watchPostEffect } from 'vue'

import CopyToClipboard from '@/components/CopyToClipboard.vue'

const { as, text, copy, title } = defineProps<{
  as: keyof HTMLElementTagNameMap
  text?: string | null
  copy?: string | null
  title?: string
}>()
const slots = useSlots()
const enabled = computed(() => !!text || !!slots.content)
const hasDialog = computed(() => as === 'button' && !!copy)
const target = useTemplateRef<HTMLElement>('target')
const panel = useTemplateRef('panel')
const trigger = computed(() => target.value!.closest<HTMLElement>('a[href], button') ?? target.value!)
const table = computed(() => target.value!.closest('[data-table-list]'))
const page = computed(() => target.value!.closest('#page'))
const open = ref(false)
let hoverTimer: number | undefined
let hovering = false

const hide = () => {
  clearTimeout(hoverTimer)
  open.value = false
  if (closeActive === hide) {
    closeActive = undefined
  }
}

const show = () => {
  clearTimeout(hoverTimer)
  if (closeActive !== hide) {
    closeActive?.()
    closeActive = hide
  }
  open.value = true
}

const onClick = (event: PointerEvent) => {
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
    !inside(target.value!, event.relatedTarget) &&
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
  if (target.value && !inside(trigger.value, event.relatedTarget)) {
    hide()
  }
}
const onOutsideClick = (event: MouseEvent) => {
  if (!inside(trigger.value, event.target)) {
    hide()
  }
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    if (panel.value?.contains(document.activeElement)) {
      trigger.value.focus({ preventScroll: true })
    }
    hide()
    event.preventDefault()
  } else if (event.key === 'Tab' && !event.shiftKey && event.target === trigger.value && copy) {
    event.preventDefault()
    panel.value?.querySelector('button')?.focus({ preventScroll: true })
  }
}

// Resume the page's tab order at the trigger after visiting the teleported copy button.
const leavePanel = (event: KeyboardEvent) => {
  if (event.shiftKey) {
    event.preventDefault()
  }
  trigger.value.focus({ preventScroll: true })
}

const showAt = (popup: HTMLElement, anchor: HTMLElement) => {
  const initial = anchor.getBoundingClientRect()
  const header = table.value?.querySelector('[data-table-header]') ?? page.value?.querySelector('header')
  const headerBottom = header?.getBoundingClientRect().bottom ?? 0
  const above = initial.top - headerBottom >= popup.offsetHeight
  if (supportsAnchorPosition) {
    anchor.style.anchorName = '--tooltip'
    popup.style.positionArea = above ? 'top' : 'bottom'
    return () => anchor.style.removeProperty('anchor-name')
  }

  const centered = initial.left + (initial.width - popup.offsetWidth) / 2
  const maxLeft = document.documentElement.clientWidth - popup.offsetWidth
  const offsetX = Math.max(0, Math.min(centered, maxLeft)) - initial.left
  let frame: number
  const place = () => {
    const { left, top, bottom } = anchor.getBoundingClientRect()
    popup.style.left = left + offsetX + 'px'
    popup.style.top = (above ? top - popup.offsetHeight : bottom) + 'px'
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

    const stopPositioning = showAt(popup, target.value!)
    document.addEventListener('click', onOutsideClick, true)
    document.addEventListener('keydown', onKeydown, true)
    onCleanup(() => {
      stopPositioning()
      document.removeEventListener('click', onOutsideClick, true)
      document.removeEventListener('keydown', onKeydown, true)
    })
  },
  { flush: 'post' }
)

watchPostEffect((onCleanup) => {
  if (!enabled.value) {
    return
  }
  const element = target.value!
  const controller = new AbortController()
  const options = { signal: controller.signal }
  element.addEventListener('pointerenter', onHover, options)
  element.addEventListener('pointermove', onHover, options)
  element.addEventListener('pointerleave', onPointerLeave, options)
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
