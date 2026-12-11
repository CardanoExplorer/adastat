<template>
  <div>
    <fieldset :class="groupClass">
      <legend class="sr-only">{{ t('poe.select.merkle') }}</legend>
      <label v-for="(label, value) in evidenceModes" :key="value" :class="choiceClass">
        <input v-model="mode" :name="`${id}-evidence`" type="radio" :value="value" class="sr-only" />
        {{ t(label) }}
      </label>
    </fieldset>
    <p class="mt-2 text-2xs leading-4 opacity-70">
      {{ t(mode === 'leaves' ? 'poe.leaves.list.desc' : 'poe.inclusion_proof.desc') }}
    </p>
    <PoeFileInput
      class="mt-3"
      :kind="mode"
      :file="check.evidenceFile"
      :disabled="check.evidence?.status === 'checking'"
      @select="selectEvidence" />

    <div role="status" aria-atomic="true">
      <div
        v-if="check.evidence"
        class="mt-3 rounded p-2.5 text-xs leading-5"
        :class="statusColor(check.evidence.status)">
        <template v-if="check.evidence.status === 'valid'">
          {{
            t(mode === 'leaves' ? 'poe.leaves.list.valid' : 'poe.inclusion_proof.valid', { n: check.evidence.count })
          }}
          <p class="mt-1 text-2xs">
            {{
              t('poe.leaf.algorithm', {
                algorithm: check.evidence.algorithms.map((algorithm) => algorithm || t('not_specified')).join(', '),
              })
            }}
          </p>
        </template>
        <template v-else>{{ t(evidenceMessages[check.evidence.status]) }}</template>
      </div>
    </div>

    <template v-if="verified">
      <fieldset class="mt-3" :class="groupClass">
        <legend class="sr-only">{{ t('verify') }}</legend>
        <label v-for="(label, value) in candidateModes" :key="value" :class="choiceClass">
          <input
            v-model="candidateMode"
            :name="`${id}-candidate`"
            type="radio"
            :value="value"
            :disabled="value === 'file' && !verified.canCheckFile"
            class="sr-only" />
          {{ t(label) }}
        </label>
      </fieldset>
      <p :id="`${id}-hint`" class="mt-2 text-2xs leading-4 opacity-70">
        {{ t(candidateMode === 'file' ? 'poe.check.collection.desc' : 'poe.check.leaf.desc') }}
      </p>
      <PoeFileInput
        v-if="candidateMode === 'file'"
        kind="collection"
        class="mt-3"
        :file="check.file"
        :disabled="check.fileResult?.status === 'checking'"
        @select="(file) => submitCandidate(check, { type: 'file', file })" />
      <form
        v-else
        class="mt-3"
        @submit.prevent="submitCandidate(check, { type: 'leaf', fingerprint: check.fingerprint })">
        <label :for="`${id}-leaf`" class="block text-2xs font-medium">{{ t('poe.leaf.fingerprint') }}</label>
        <div class="mt-1 flex gap-2">
          <input
            :id="`${id}-leaf`"
            ref="fingerprintInput"
            :value="check.fingerprint"
            :placeholder="t('poe.leaf.fingerprint.placeholder')"
            :aria-describedby="`${id}-hint`"
            :aria-invalid="check.leafResult?.status === 'invalid' || undefined"
            :disabled="check.leafResult?.status === 'checking'"
            type="text"
            autocapitalize="off"
            autocomplete="off"
            spellcheck="false"
            class="min-w-0 grow rounded border border-sky-200 bg-white px-2.5 py-2 font-mono text-xs focus-visible:outline-sky-500 dark:border-gray-700 dark:bg-gray-900"
            @input="editFingerprint" />
          <button
            type="submit"
            :disabled="!check.fingerprint.trim() || check.leafResult?.status === 'checking'"
            class="shrink-0 rounded bg-sky-700 px-3 py-2 text-xs font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-sky-600">
            {{ t('verify') }}
          </button>
        </div>
      </form>

      <div role="status" aria-atomic="true">
        <p v-if="result" class="mt-3 rounded p-2.5 text-xs leading-5" :class="statusColor(result.status)">
          {{
            result.status === 'matched'
              ? t('poe.collection.matched', { index: result.index + 1 })
              : t(candidateMessages[result.status])
          }}
        </p>
      </div>
      <button
        v-if="result?.status === 'partial'"
        type="button"
        class="mt-1 rounded px-2.5 py-2 text-xs font-medium text-sky-700 underline underline-offset-2 dark:text-cyan-300"
        @click="showFingerprint">
        {{ t('poe.check.leaf') }}
      </button>
    </template>
    <p class="mt-3 border-t border-slate-200 pt-2 text-2xs leading-4 opacity-70 dark:border-gray-700">
      {{ t('poe.merkle.local_privacy') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowReactive, toRaw, useId, useTemplateRef } from 'vue'

import { t } from '@/i18n'
import type {
  CandidateMode,
  CandidateResult,
  EvidenceMode,
  EvidenceResult,
  MerkleCommitment,
  MerkleReply,
  MerkleRequest,
} from '@/utils/poe-merkle-check.worker'
import MerkleCheckWorker from '@/utils/poe-merkle-check.worker.ts?worker'

import PoeFileInput from '@/components/PoeFileInput.vue'

const { commitment, transactionHash } = defineProps<{ commitment: MerkleCommitment; transactionHash: string }>()
const evidenceModes = { leaves: 'poe.leaves.list', proof: 'poe.inclusion_proof' } as const
const candidateModes = { file: 'poe.check.collection', leaf: 'poe.check.leaf' } as const
const evidenceMessages = {
  checking: 'poe.checking.merkle',
  invalid: 'poe.merkle.evidence.invalid',
  mismatch: 'poe.merkle.evidence.mismatch',
  error: 'poe.file.check_failed',
} as const
const candidateMessages = {
  checking: 'poe.checking.collection',
  invalid: 'poe.leaf.fingerprint.invalid',
  not_found: 'poe.collection.not_found',
  partial: 'poe.collection.partial',
  error: 'poe.file.check_failed',
} as const
const groupClass = 'grid min-w-0 grid-cols-2 rounded-lg bg-white/80 p-1 dark:bg-gray-800/30'
const choiceClass =
  'relative flex min-h-11 cursor-pointer items-center justify-center rounded-md px-2 py-2 text-center text-xs text-slate-600 transition-colors hover:text-slate-900 has-checked:bg-white has-checked:font-medium has-checked:text-slate-900 has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-disabled:cursor-default has-disabled:opacity-50 dark:text-gray-400 dark:hover:text-gray-100 dark:has-checked:bg-gray-800 dark:has-checked:text-gray-100'
const statusColor = (status: EvidenceResult['status'] | CandidateResult['status'] | 'checking') => {
  if (status === 'checking') {
    return 'bg-sky-100/80 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100'
  }
  if (status === 'partial') {
    return 'bg-amber-100/80 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'
  }
  return status === 'valid' || status === 'matched'
    ? 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'
    : 'bg-red-100/80 text-red-900 dark:bg-red-900/40 dark:text-red-100'
}

const checking = { status: 'checking' } as const
type Check = {
  worker?: Worker
  evidenceFile?: File
  evidence?: EvidenceResult | typeof checking
  candidateMode: CandidateMode
  file?: File
  fileResult?: CandidateResult | typeof checking
  fingerprint: string
  submittedFingerprint?: string
  leafResult?: CandidateResult | typeof checking
}
const newCheck = () => shallowReactive<Check>({ candidateMode: 'file', fingerprint: '' })
const checks = { leaves: newCheck(), proof: newCheck() }
const id = useId()
const mode = ref<EvidenceMode>('leaves')
const check = computed(() => checks[mode.value])
const verified = computed(() => (check.value.evidence?.status === 'valid' ? check.value.evidence : undefined))
const candidateMode = computed({
  get: () => (verified.value?.canCheckFile ? check.value.candidateMode : 'leaf'),
  set: (value: CandidateMode) => {
    check.value.candidateMode = value
  },
})
const result = computed(() => (candidateMode.value === 'file' ? check.value.fileResult : check.value.leafResult))
const fingerprintInput = useTemplateRef<HTMLInputElement>('fingerprintInput')
const showFingerprint = async () => {
  candidateMode.value = 'leaf'
  await nextTick()
  fingerprintInput.value?.focus()
}

const stopWorker = (state: Check) => {
  if (state.worker) {
    state.worker.onmessage = null
    state.worker.onerror = null
    state.worker.terminate()
    state.worker = undefined
  }
}
onBeforeUnmount(() => Object.values(checks).forEach(stopWorker))

const submitCandidate = (state: Check, request: Exclude<MerkleRequest, { type: 'evidence' }>) => {
  if (state.worker) {
    if (request.type === 'file') {
      state.file = request.file
      state.fileResult = checking
    } else {
      state.submittedFingerprint = request.fingerprint
      state.leafResult = checking
    }
    state.worker.postMessage(request)
  }
}
const editFingerprint = (event: Event) => {
  check.value.fingerprint = (event.currentTarget as HTMLInputElement).value
  check.value.submittedFingerprint = undefined
  check.value.leafResult = undefined
}

const selectEvidence = (file: File) => {
  const state = check.value
  stopWorker(state)
  state.evidenceFile = file
  state.evidence = checking
  state.fileResult = undefined
  state.leafResult = undefined
  const worker = new MerkleCheckWorker()
  state.worker = worker
  worker.onmessage = ({ data }: MessageEvent<MerkleReply>) => {
    if (data.type === 'evidence') {
      state.evidence = data.result
      if (data.result.status === 'valid') {
        if (state.file && data.result.canCheckFile) {
          submitCandidate(state, { type: 'file', file: state.file })
        }
        if (state.submittedFingerprint) {
          submitCandidate(state, { type: 'leaf', fingerprint: state.submittedFingerprint })
        }
      } else {
        stopWorker(state)
      }
    } else if (data.type === 'file') {
      state.fileResult = data.result
    } else {
      state.leafResult = data.result
    }
  }
  worker.onerror = () => {
    state.evidence = { status: 'error' }
    stopWorker(state)
  }
  worker.postMessage({
    type: 'evidence',
    mode: mode.value,
    file,
    commitment: toRaw(commitment),
    transactionHash,
  } satisfies MerkleRequest)
}
</script>
