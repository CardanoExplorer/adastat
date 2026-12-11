<template>
  <div
    class="relative flex min-w-0 flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
    :class="[
      kind === 'original' || kind === 'encrypted' ? 'min-h-28' : 'min-h-24',
      colors.focus,
      dragging ? colors.active : colors.idle,
    ]"
    @dragover.prevent="onDragOver"
    @dragleave="dragging = false"
    @drop.prevent="onDrop">
    <input
      type="file"
      :accept="field.accept"
      :aria-label="label"
      :aria-description="file && `${file.name} · ${formatBytes(file.size)}`"
      :disabled="disabled"
      class="absolute inset-0 z-1 size-full cursor-pointer opacity-0 disabled:pointer-events-none"
      @change="onFileInput" />
    <DownloadIcon aria-hidden="true" class="size-8 opacity-50" />
    <template v-if="file && !dragging">
      <div class="mt-3 max-w-full text-xs font-medium wrap-anywhere">{{ file.name }}</div>
      <div class="mt-1 text-2xs opacity-70">{{ formatBytes(file.size) }}</div>
      <div v-if="!disabled" class="mt-2 text-2xs opacity-70">{{ t('poe.click_to_replace_file') }}</div>
    </template>
    <div v-else class="mt-3 text-xs font-medium">{{ t(dragging ? field.release : field.drop) }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import DownloadIcon from '@/assets/icons/download.svg?component'

import { type I18nKey, t } from '@/i18n'
import { formatBytes } from '@/utils/formatter'

type FileKind = 'original' | 'encrypted' | 'leaves' | 'proof' | 'collection'
type FileField = { label: I18nKey; drop: I18nKey; release: I18nKey; accept?: string }

const fields: Record<FileKind, FileField> = {
  original: { label: 'poe.select.file', drop: 'poe.drop.file', release: 'poe.release.file' },
  encrypted: { label: 'poe.select.encrypted', drop: 'poe.drop.encrypted', release: 'poe.release.encrypted' },
  leaves: {
    label: 'poe.select.merkle',
    drop: 'poe.drop.cbor',
    release: 'poe.release.merkle',
    accept: 'application/cbor,.cbor',
  },
  proof: {
    label: 'poe.select.merkle',
    drop: 'poe.drop.json',
    release: 'poe.release.merkle',
    accept: 'application/json,.json',
  },
  collection: { label: 'poe.select.collection', drop: 'poe.drop.collection', release: 'poe.release.file' },
}
const palettes = {
  sky: {
    focus: 'has-focus-visible:outline-sky-500 dark:has-focus-visible:outline-cyan-400',
    idle: 'border-sky-300 bg-sky-50/40 hover:border-sky-400 dark:border-gray-600 dark:bg-gray-950/15 dark:hover:border-sky-700',
    active: 'border-sky-500 bg-sky-100/70 dark:border-sky-400 dark:bg-sky-900/30',
  },
  violet: {
    focus: 'has-focus-visible:outline-violet-500 dark:has-focus-visible:outline-violet-400',
    idle: 'border-violet-300 bg-violet-50/40 hover:border-violet-400 dark:border-violet-800 dark:bg-violet-950/15 dark:hover:border-violet-700',
    active: 'border-violet-500 bg-violet-100/70 dark:border-violet-400 dark:bg-violet-900/30',
  },
}
const { kind, file, itemNumber, disabled } = defineProps<{
  kind: FileKind
  file?: File
  itemNumber?: number
  disabled?: boolean
}>()
const emit = defineEmits<{ select: [file: File] }>()
const field = computed(() => fields[kind])
const label = computed(() => {
  const name = t(field.value.label)
  return itemNumber === undefined ? name : `${name} (${t('poe.file.n', { n: itemNumber })})`
})
const colors = computed(() => (kind === 'encrypted' ? palettes.violet : palettes.sky))
const dragging = ref(false)

const selectFile = (selected?: File) => {
  if (selected && !disabled) {
    emit('select', selected)
  }
}
const onFileInput = (event: Event) => {
  const input = event.currentTarget as HTMLInputElement
  const selected = input.files?.[0]
  input.value = ''
  selectFile(selected)
}
const onDragOver = (event: DragEvent) => {
  if (event.dataTransfer) {
    dragging.value = !disabled && event.dataTransfer.types.includes('Files')
    event.dataTransfer.dropEffect = dragging.value ? 'copy' : 'none'
  }
}
const onDrop = (event: DragEvent) => {
  dragging.value = false
  selectFile(event.dataTransfer?.files[0])
}
</script>
