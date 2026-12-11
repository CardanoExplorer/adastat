<template>
  <div class="inline-flex items-center align-middle">
    <span
      class="relative rounded-sx px-2.5 py-0.5 text-2xs font-medium whitespace-nowrap text-slate-700"
      :class="[
        colorClass ?? colors[choice],
        choice === 'not_voted' && !colorClass ? 'dark:text-gray-300' : 'dark:text-gray-900',
        { 'line-through': invalidation },
      ]">
      <slot>{{ t(choice) }}</slot>
    </span>
    <template v-if="reason">
      <button
        v-if="supportsPopover"
        ref="warning"
        type="button"
        :aria-label="reason"
        class="ml-1 inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded text-orange-600 dark:text-orange-400">
        <WarningIcon aria-hidden="true" class="size-4 stroke-[1.5]" />
      </button>
      <span v-else class="ml-1.5 max-w-52 font-sans text-xs whitespace-normal text-amber-700 dark:text-orange-300">
        {{ reason }}
      </span>
      <VTooltip v-if="warning" :target="warning" :text="reason" open-on-click />
    </template>
    <VoteDetailsButton v-if="details?.json" v-bind="details" />
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import WarningIcon from '@/assets/icons/warning.svg?component'

import { t } from '@/i18n'
import type { GovActionVoteRow } from '@/utils/gov-actions'
import type { VoteDetailsSource } from '@/utils/votes'

import VTooltip, { supportsPopover } from '@/components/VTooltip.vue'
import VoteDetailsButton from '@/components/VoteDetailsButton.vue'

type Vote = GovActionVoteRow['vote']
// Pool and DRep histories return the replacement vote in lowercase.
type Invalidation = GovActionVoteRow['invalidation'] | { reason: 'superseded'; vote: Vote }

const { vote, invalidation, colorClass, details } = defineProps<{
  vote?: Vote | 'not_voted' | null
  invalidation?: Invalidation
  colorClass?: string
  details?: VoteDetailsSource
}>()
const colors = {
  yes: 'bg-up-300 dark:bg-up-400',
  no: 'bg-down-300 dark:bg-down-400',
  abstain: 'bg-slate-300 dark:bg-gray-400',
  not_voted: 'bg-sky-100 dark:bg-gray-800',
}
const choice = computed(() => vote ?? 'not_voted')
const reason = computed(() => {
  if (invalidation?.reason === 'superseded') {
    return t('vote.invalid.superseded', { vote: t(invalidation.vote.toLowerCase() as Vote) })
  }
  return invalidation ? t(`vote.invalid.${invalidation.reason}`) : undefined
})
const warning = useTemplateRef('warning')
</script>
