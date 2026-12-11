<template>
  <div v-if="envelope">
    <form autocomplete="off" @submit.prevent="openFile">
      <PoeFileInput kind="encrypted" :file="file" :item-number="itemNumber" :disabled="opening" @select="selectFile" />

      <label :for="id" class="mt-3 block text-2xs font-medium">{{ t(credentialLabel) }}</label>
      <div
        class="mt-1 flex rounded border border-slate-300 bg-white focus-within:border-violet-500 dark:border-gray-700 dark:bg-gray-900 dark:focus-within:border-violet-400">
        <input
          :id="id"
          v-model="credential"
          :type="visible ? 'text' : 'password'"
          :placeholder="t(`${credentialLabel}.placeholder`)"
          :aria-describedby="`${id}-hint`"
          :disabled="opening"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          class="min-w-0 grow rounded bg-transparent px-2.5 py-2 text-xs" />
        <button
          type="button"
          :aria-controls="id"
          :disabled="opening"
          class="shrink-0 rounded px-2.5 text-xs text-violet-700 dark:text-violet-300"
          @click="visible = !visible">
          {{ t(visible ? 'hide' : 'show') }}
        </button>
      </div>
      <p :id="`${id}-hint`" class="mt-1 text-2xs opacity-70">{{ t(`${credentialLabel}.desc`) }}</p>
      <button
        type="submit"
        :disabled="!file || !credential.trim() || opening"
        class="mt-3 w-full rounded bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-violet-700 dark:hover:bg-violet-600">
        {{ t(opening ? 'poe.opening' : 'poe.open.and_verify') }}
      </button>
    </form>

    <div role="status" aria-atomic="true">
      <p
        v-if="state.status !== 'idle'"
        class="mt-3 rounded p-2.5 text-xs leading-5"
        :class="{
          'bg-violet-100/80 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100': opening,
          'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100': state.status === 'opened',
          'bg-red-100/80 text-red-900 dark:bg-red-900/40 dark:text-red-100':
            state.status === 'failed' || state.status === 'hash_mismatch',
        }">
        {{ t(messages[state.status]) }}
      </p>
    </div>
    <a
      v-if="state.status === 'opened'"
      :href="state.url"
      :download="state.name"
      class="mt-2 block rounded border border-emerald-400 px-3 py-2 text-center text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-200 dark:hover:bg-emerald-950/30">
      {{ t('poe.save_opened_file') }}
    </a>
  </div>
</template>

<script lang="ts">
import type { SealedFileEnvelope } from '@/utils/poe-sealed-open.worker'

export type EnvelopeHeader = { scheme: number; aead?: string; kem?: string; passphrase?: { alg?: string } }
export const isSupportedEnvelope = (enc?: EnvelopeHeader): enc is SealedFileEnvelope =>
  enc?.scheme === 1 &&
  enc.aead === 'chacha20-poly1305-stream64k' &&
  (enc.kem === 'x25519' ||
    enc.kem === 'mlkem768x25519' ||
    (enc.kem === undefined && enc.passphrase?.alg === 'argon2id'))
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, toRaw, useId, watch } from 'vue'

import { t } from '@/i18n'
import type { FileHashes } from '@/utils/poe-file-hashes'
import type { OpenFileRequest, OpenFileResult } from '@/utils/poe-sealed-open.worker'
import SealedOpenWorker from '@/utils/poe-sealed-open.worker.ts?worker'

import PoeFileInput from '@/components/PoeFileInput.vue'

type OpenState =
  { status: 'idle' | 'opening' | 'failed' | 'hash_mismatch' } | { status: 'opened'; url: string; name: string }
const messages = {
  opening: 'poe.opening.desc',
  opened: 'poe.sealed.opened',
  failed: 'poe.sealed.failed',
  hash_mismatch: 'poe.hash_mismatch',
} as const
const { enc, hashes, itemNumber } = defineProps<{ enc: EnvelopeHeader; hashes: FileHashes; itemNumber: number }>()
const envelope = computed(() => (isSupportedEnvelope(enc) ? enc : undefined))
const id = useId()
const file = shallowRef<File>()
const credential = ref('')
const visible = ref(false)
const credentialLabel = computed(() => (enc.passphrase ? 'poe.passphrase' : 'poe.identity_seed'))
const state = shallowRef<OpenState>({ status: 'idle' })
const opening = computed(() => state.value.status === 'opening')
let worker: Worker | undefined

const clearDownload = () => {
  if (state.value.status === 'opened') {
    URL.revokeObjectURL(state.value.url)
  }
}
const stopWorker = () => {
  if (worker) {
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
    worker = undefined
  }
}
onBeforeUnmount(() => {
  stopWorker()
  clearDownload()
})
const selectFile = (selected: File) => {
  clearDownload()
  file.value = selected
  state.value = { status: 'idle' }
}
watch(credential, () => {
  if (state.value.status === 'failed' || state.value.status === 'hash_mismatch') {
    state.value = { status: 'idle' }
  }
})

const openFile = () => {
  const selected = file.value
  const encryption = envelope.value
  if (!encryption || !selected || !credential.value.trim() || opening.value) {
    return
  }
  clearDownload()
  state.value = { status: 'opening' }
  const finish = (result: OpenFileResult) => {
    stopWorker()
    if (result.status === 'opened') {
      credential.value = ''
      visible.value = false
      state.value = {
        status: 'opened',
        url: URL.createObjectURL(result.blob),
        name: selected.name.replace(/\.(sealed|enc|encrypted)$/i, '') + '.opened',
      }
    } else {
      state.value = result
    }
  }
  worker = new SealedOpenWorker()
  worker.onmessage = ({ data }: MessageEvent<OpenFileResult>) => finish(data)
  worker.onerror = () => finish({ status: 'failed' })
  worker.postMessage({
    file: selected,
    enc: toRaw(encryption),
    hashes: { ...hashes },
    credential: credential.value,
  } satisfies OpenFileRequest)
}
</script>
