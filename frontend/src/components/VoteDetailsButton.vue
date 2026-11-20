<template>
  <button
    v-if="reference && (details.comment || details.rationale)"
    type="button"
    :data-vote="`${reference.txHash}#${reference.txIndex}`"
    :aria-label="label"
    :title="label"
    aria-haspopup="dialog"
    aria-controls="vote-details-panel"
    class="ml-1 inline-flex size-6 items-center justify-center rounded align-middle text-slate-600 hover:text-sky-700 dark:text-gray-400 dark:hover:text-sky-400"
    @click="openModal('vote_details', { ...reference, details }).catch(console.error)">
    <InfoIcon aria-hidden="true" class="size-4" />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import InfoIcon from '@/assets/icons/info.svg?component'

import { t } from '@/i18n'
import { openModal } from '@/utils/modals'
import { type VoteMetadata, getVoteDetails, readVoteReference } from '@/utils/votes'

const { txHash, txIndex, json } = defineProps<{
  txHash: string | null
  txIndex: number | null
  json: VoteMetadata | null
}>()
const reference = computed(() => readVoteReference(txHash, txIndex))
const details = computed(() => getVoteDetails(json))
const label = computed(() => `${t(details.value.comment ? 'comment' : 'rationale')}: ${t('show.more')}`)
</script>
