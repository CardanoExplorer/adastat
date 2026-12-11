<template>
  <div>
    <div
      class="relative flex min-h-28 min-w-0 flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky-500 dark:has-focus-visible:outline-cyan-400"
      :class="
        dragging
          ? 'border-sky-500 bg-sky-100/70 dark:border-sky-400 dark:bg-sky-900/30'
          : 'border-sky-300 bg-sky-50/40 hover:border-sky-400 dark:border-gray-600 dark:bg-gray-950/15 dark:hover:border-sky-700'
      "
      @dragover.prevent="onDragOver"
      @dragleave="dragging = false"
      @drop.prevent="onDrop">
      <input
        type="file"
        :aria-label="`${t('poe.select.file')} (${t('poe.file.n', { n: itemNumber })})`"
        :aria-description="check && `${check.file.name} · ${formatBytes(check.file.size)}`"
        :disabled="checking"
        class="absolute inset-0 z-1 size-full cursor-pointer opacity-0 disabled:pointer-events-none"
        @change="onFileInput" />
      <DownloadIcon aria-hidden="true" class="size-8 opacity-50" />
      <template v-if="check && !dragging">
        <div class="mt-3 max-w-full text-xs font-medium wrap-anywhere">{{ check.file.name }}</div>
        <div class="mt-1 text-2xs opacity-70">{{ formatBytes(check.file.size) }}</div>
        <div v-if="!checking" class="mt-2 text-2xs opacity-70">{{ t('poe.click_to_replace_file') }}</div>
      </template>
      <div v-else class="mt-3 text-xs font-medium">{{ t(dragging ? 'poe.release.file' : 'poe.drop.file') }}</div>
    </div>

    <dl v-if="check?.status === 'done'" class="mt-3 space-y-1.5 rounded bg-white/60 p-2.5 text-xs dark:bg-gray-950/25">
      <div v-for="result of check.results" :key="result.algorithm" class="flex flex-wrap items-baseline gap-x-2">
        <dt class="font-mono">{{ result.algorithm }}</dt>
        <dd :class="result.matches ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'">
          {{ t(result.matches ? 'poe.fingerprint.matches' : 'poe.fingerprint.mismatch') }}
        </dd>
      </div>
    </dl>
    <div role="status" aria-atomic="true">
      <p v-if="checking" class="mt-3 flex items-center gap-2 text-xs">
        <SpinnerIcon aria-hidden="true" class="size-4 motion-safe:animate-spin" />
        {{ t('poe.calculating_fingerprints') }}
      </p>
      <p v-else-if="check?.status === 'error'" class="mt-3 text-xs text-amber-700 dark:text-amber-300">
        {{ t('poe.file.check_failed') }}
      </p>
      <p
        v-else-if="check?.status === 'done'"
        class="mt-3 rounded p-2.5 text-xs"
        :class="
          matches
            ? 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'
            : 'bg-red-100/80 text-red-900 dark:bg-red-900/40 dark:text-red-100'
        ">
        {{ t(matches ? 'poe.file.matches_item' : 'poe.file.does_not_match_item', { n: itemNumber }) }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

import DownloadIcon from '@/assets/icons/download.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import { formatBytes } from '@/utils/formatter'
import type { FileCheckRequest, FileCheckResult, FileHashes } from '@/utils/poe-file-check.worker'
import FileCheckWorker from '@/utils/poe-file-check.worker.ts?worker'

const { hashes, itemNumber } = defineProps<{ hashes: FileHashes; itemNumber: number }>()
const check = shallowRef<{ file: File } & ({ status: 'checking' } | FileCheckResult)>()
const checking = computed(() => check.value?.status === 'checking')
const matches = computed(() => check.value?.status === 'done' && check.value.results.every((result) => result.matches))
const dragging = ref(false)
let worker: Worker | undefined
const stopWorker = () => {
  worker?.terminate()
  worker = undefined
}
onBeforeUnmount(stopWorker)

const checkFile = (file?: File) => {
  if (!file || checking.value) {
    return
  }
  check.value = { file, status: 'checking' }
  const finish = (result: FileCheckResult) => {
    stopWorker()
    check.value = { file, ...result }
  }
  worker = new FileCheckWorker()
  worker.onmessage = ({ data }: MessageEvent<FileCheckResult>) => finish(data)
  worker.onerror = () => finish({ status: 'error' })
  worker.postMessage({ file, hashes: { ...hashes } } satisfies FileCheckRequest)
}

const onFileInput = (event: Event) => {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  checkFile(file)
}
const onDragOver = (event: DragEvent) => {
  if (event.dataTransfer) {
    dragging.value = !checking.value && event.dataTransfer.types.includes('Files')
    event.dataTransfer.dropEffect = dragging.value ? 'copy' : 'none'
  }
}
const onDrop = (event: DragEvent) => {
  dragging.value = false
  checkFile(event.dataTransfer?.files[0])
}
</script>
