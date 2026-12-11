<template>
  <div>
    <fieldset v-if="envelope" class="grid min-w-0 grid-cols-2 rounded-lg bg-white/80 p-1 dark:bg-gray-800/30">
      <legend class="sr-only">{{ t('poe.file.n', { n: itemNumber }) }}</legend>
      <label
        v-for="(label, value) in modes"
        :key="value"
        class="relative flex min-h-11 cursor-pointer items-center justify-center rounded-md px-2 py-2 text-center text-xs transition-colors has-focus-visible:outline-2 has-focus-visible:-outline-offset-2"
        :class="
          mode === value
            ? 'bg-white font-medium shadow-sm dark:bg-gray-800'
            : 'text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-100'
        ">
        <input v-model="mode" :name="groupName" type="radio" :value="value" class="sr-only" />
        {{ t(label) }}
      </label>
    </fieldset>
    <div v-else class="text-xs font-medium">{{ t('poe.check.file') }}</div>

    <p class="mt-2 text-2xs leading-4 opacity-70">
      {{ t(selectedEnvelope ? 'poe.open.sealed.desc' : 'poe.check.file.desc') }}
    </p>
    <KeepAlive>
      <PoeItemSealedOpen
        v-if="selectedEnvelope"
        class="mt-3"
        :enc="selectedEnvelope"
        :hashes="hashes"
        :item-number="itemNumber" />
      <PoeItemFileCheck v-else class="mt-3" :hashes="hashes" :item-number="itemNumber" />
    </KeepAlive>
    <p class="mt-3 border-t border-slate-200 pt-2 text-2xs leading-4 opacity-70 dark:border-gray-700">
      {{ t('poe.file.stays_local') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import { t } from '@/i18n'
import type { FileHashes } from '@/utils/poe-file-hashes'

import PoeItemFileCheck from '@/components/PoeItemFileCheck.vue'
import PoeItemSealedOpen, { type EnvelopeHeader, isSupportedEnvelope } from '@/components/PoeItemSealedOpen.vue'

const { enc, hashes, itemNumber } = defineProps<{ enc?: EnvelopeHeader; hashes: FileHashes; itemNumber: number }>()
const modes = { original: 'poe.check.file', sealed: 'poe.open.sealed.file' } as const
const mode = ref<keyof typeof modes>('original')
const groupName = useId()
const envelope = computed(() => (isSupportedEnvelope(enc) ? enc : undefined))
const selectedEnvelope = computed(() => (mode.value === 'sealed' ? envelope.value : undefined))
</script>
