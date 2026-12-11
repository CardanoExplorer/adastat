<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    class="size-6 shrink-0 rounded p-1 opacity-80 transition-opacity hover:opacity-100"
    @click.stop.prevent="download">
    <DownloadIcon aria-hidden="true" class="size-full stroke-2" />
  </button>
</template>

<script setup lang="ts">
import { hexToBytes } from '@noble/hashes/utils.js'
import { computed } from 'vue'

import DownloadIcon from '@/assets/icons/download.svg?component'

import { t } from '@/i18n'

const { text, filename } = defineProps<{ text: string; filename: `${string}.json` | `${string}.plutus` }>()
const label = computed(() => `${t('download')} ${filename}`)

const download = () => {
  const blob = filename.endsWith('.plutus')
    ? new Blob([hexToBytes(text)], { type: 'application/octet-stream' })
    : new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Give the browser time to start reading the file before releasing its URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 100)
}
</script>
