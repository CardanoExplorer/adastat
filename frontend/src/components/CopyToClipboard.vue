<template>
  <button
    type="button"
    :aria-label="t(copied ? 'clipboard.copied' : 'clipboard.copy')"
    :title="t(copied ? 'clipboard.copied' : 'clipboard.copy')"
    class="shrink-0 opacity-80 transition-opacity hover:opacity-100"
    @click.stop.prevent="copy">
    <CopyIcon aria-hidden="true" class="stroke-2" :class="{ '*:last:hidden': !copied }" />
  </button>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'

import CopyIcon from '@/assets/icons/copy.svg?component'

import { t } from '@/i18n'

const { text } = defineProps<{ text: string }>()
const copied = ref(false)
let timer: number | undefined,
  active = true
const copy = async () => {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      if (active) {
        clearTimeout(timer)
        copied.value = true
        timer = window.setTimeout(() => {
          copied.value = false
        }, 2000)
      }
    }
  } catch {
    // Keep the identifier selectable when clipboard access is unavailable.
  }
}
onUnmounted(() => {
  active = false
  clearTimeout(timer)
})
</script>
