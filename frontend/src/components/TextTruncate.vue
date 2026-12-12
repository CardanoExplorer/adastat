<template>
  <component
    :is="isButton ? 'button' : 'span'"
    ref="viewport"
    :type="isButton ? 'button' : undefined"
    :aria-haspopup="isButton && copy ? 'dialog' : undefined"
    :aria-expanded="isButton && copy ? tooltipOpen : undefined"
    :class="{ 'text-start select-text': isButton }"
    :title="truncated && !tooltipOpen ? text : undefined"
    class="inline-grid max-w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] justify-end overflow-x-clip align-top whitespace-nowrap">
    <span
      ref="measure"
      aria-hidden="true"
      :data-text="parts ? undefined : text"
      class="pointer-events-none col-span-full row-start-1 w-max select-none [text-decoration-skip-ink:none] before:text-transparent before:content-[attr(data-text)] before:forced-color-adjust-none">
      <span
        v-for="(part, index) of parts"
        :key="index"
        :class="part.highlight"
        :data-text="part.text"
        class="before:text-transparent before:content-[attr(data-text)] before:forced-color-adjust-none" />
    </span>
    <span class="col-start-1 row-start-1 truncate contain-[inline-size]">
      <template v-if="parts">
        <span v-for="(part, index) of parts" :key="index" :class="part.highlight">{{ part.text }}</span>
      </template>
      <template v-else>{{ text }}</template>
    </span>
    <span
      v-if="tail"
      aria-hidden="true"
      :data-tail="tail"
      :class="highlight"
      class="col-start-2 row-start-1 before:content-[attr(data-tail)]" />
    <VTooltip
      v-if="truncated && viewport"
      :target="viewport"
      :text="text"
      :copy="copy"
      @toggle="tooltipOpen = $event" />
  </component>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watchPostEffect } from 'vue'

import VTooltip, { supportsPopover } from '@/components/VTooltip.vue'

const {
  text,
  tailLength = 6,
  copy,
  highlight,
} = defineProps<{
  text: string
  tailLength?: number
  copy?: string
  highlight?: string
}>()
const viewport = useTemplateRef<HTMLElement>('viewport'),
  measure = useTemplateRef('measure')
const truncated = ref(false)
const tooltipOpen = ref(false)
const isButton = computed(
  () => supportsPopover && truncated.value && !viewport.value?.parentElement?.closest('a[href], button')
)
// Measure the same styled runs that are displayed, including any change in font weight.
const parts = computed(() => {
  if (!highlight || tailLength <= 0) {
    return undefined
  }
  if (text.length <= 2 * tailLength) {
    return [{ text, highlight }]
  }
  return [
    { text: text.slice(0, tailLength), highlight },
    { text: text.slice(tailLength, -tailLength) },
    { text: text.slice(-tailLength), highlight },
  ]
})
const tail = computed(() =>
  truncated.value && tailLength >= 1 && text.length > tailLength ? text.slice(-tailLength) : ''
)

watchPostEffect((onCleanup) => {
  const container = viewport.value!
  let availableWidth = 0,
    textWidth = 0
  const observer = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (target === container) {
        availableWidth = contentRect.width
      } else {
        textWidth = contentRect.width
      }
    }
    truncated.value = textWidth > availableWidth
  })
  observer.observe(container)
  observer.observe(measure.value!)
  onCleanup(() => observer.disconnect())
})
</script>
