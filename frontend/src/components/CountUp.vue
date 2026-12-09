<template>
  <span class="inline-grid tabular-nums">
    <span class="col-start-1 row-start-1" :class="{ 'motion-safe:opacity-0': isAnimating }">
      {{ formatNumber(value) }}
    </span>
    <span
      ref="animated"
      aria-hidden="true"
      class="pointer-events-none col-start-1 row-start-1 hidden select-none"
      :class="{ 'motion-safe:block': isAnimating }" />
  </span>
</template>

<script setup lang="ts">
import { CountUp } from 'countup.js'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { formatNumber } from '@/utils/formatter'

const { value } = defineProps<{ value: number }>()
const animated = useTemplateRef<HTMLSpanElement>('animated')
const isAnimating = ref(false)
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
let counter: CountUp | undefined

const stopCounter = () => {
  counter?.onDestroy()
  counter = undefined
  isAnimating.value = false
}

watch(
  () => value,
  (next, previous) => {
    if (motion.matches) {
      counter ??= new CountUp(animated.value!, previous, {
        startVal: previous,
        duration: 1,
        formattingFn: formatNumber,
        onCompleteCallback: () => {
          isAnimating.value = false
        },
      })
      isAnimating.value = counter.frameVal !== next
      counter.update(next)
    }
  }
)

onMounted(() => motion.addEventListener('change', stopCounter))
onBeforeUnmount(() => {
  motion.removeEventListener('change', stopCounter)
  stopCounter()
})
</script>
