<template>
  <div>
    <PoeFileInput
      kind="original"
      :file="check?.file"
      :item-number="itemNumber"
      :disabled="checking"
      @select="checkFile" />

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
import { computed, onBeforeUnmount, shallowRef } from 'vue'

import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import type { FileCheckRequest, FileCheckResult } from '@/utils/poe-file-check.worker'
import FileCheckWorker from '@/utils/poe-file-check.worker.ts?worker'
import type { FileHashes } from '@/utils/poe-file-hashes'

import PoeFileInput from '@/components/PoeFileInput.vue'

const { hashes, itemNumber } = defineProps<{ hashes: FileHashes; itemNumber: number }>()
const check = shallowRef<{ file: File } & ({ status: 'checking' } | FileCheckResult)>()
const checking = computed(() => check.value?.status === 'checking')
const matches = computed(() => check.value?.status === 'done' && check.value.results.every((result) => result.matches))
let worker: Worker | undefined
const stopWorker = () => {
  worker?.terminate()
  worker = undefined
}
onBeforeUnmount(stopWorker)

const checkFile = (file: File) => {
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
</script>
