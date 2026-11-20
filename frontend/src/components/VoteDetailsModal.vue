<template>
  <section
    id="vote-details-panel"
    ref="panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="vote-details-title"
    tabindex="-1"
    :inert="isPreparing"
    class="fixed inset-0 z-80 mx-auto flex flex-col overflow-hidden overscroll-none bg-sky-50/90 text-sm shadow-blur-xs shadow-slate-400 backdrop-blur-xs sm:bottom-auto sm:max-h-4/5 sm:w-300 sm:max-w-[80vw] sm:overflow-visible sm:rounded-b-3xl sm:backdrop-brightness-200 dark:bg-gray-900/90 dark:shadow-sky-800">
    <header
      class="relative z-2 shrink-0 bg-sky-50 pt-6 pb-4 shadow-blur shadow-sky-50 sm:mx-auto sm:w-4/5 sm:pt-10 sm:pb-0 dark:bg-gray-900 dark:shadow-gray-900">
      <div
        aria-hidden="true"
        class="absolute inset-x-0 top-0 h-11 bg-linear-to-b from-fuchsia-100/80 to-sky-50 sm:hidden dark:from-sky-950/80 dark:to-gray-900" />
      <div class="relative flex h-10 items-center">
        <h2 id="vote-details-title" class="mx-auto text-lg sm:mx-0">{{ t('comment') }}</h2>
        <button
          type="button"
          :aria-label="t('close')"
          class="absolute left-6 size-10 rotate-180 rounded-md bg-sky-100 p-3 text-slate-700 sm:hidden dark:bg-gray-800/50 dark:text-gray-300"
          @click="closeModal">
          <ChevronIcon aria-hidden="true" />
        </button>
      </div>
    </header>

    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 bottom-0 hidden h-20 bg-radial-[farthest-side_at_50%_100%] from-fuchsia-100 sm:block dark:from-sky-950" />
    <div
      class="mt-2 flex min-h-0 flex-1 flex-col overflow-auto overscroll-contain sm:my-4 sm:-mr-6 sm:mask-[linear-gradient(to_bottom,transparent_0.5rem,black_1.5rem,black_calc(100%-1.5rem),transparent_calc(100%-0.5rem))] sm:pt-2 sm:pb-4">
      <div class="mx-2 flex flex-1 flex-col sm:ml-[calc(min(60rem,64vw)/8)] sm:w-[min(60rem,64vw)]">
        <div class="px-2 pt-2 sm:px-0">
          <template v-if="'error' in vote">
            <NetworkError v-if="typeof vote.error === 'number'" :code="vote.error" inline />
            <p v-else role="alert">{{ t(vote.error === 'restore' ? 'vote.restore_error' : 'vote.not_found') }}</p>
          </template>
          <template v-else>
            <MarkdownContent v-if="vote.comment" :html="vote.comment" class="text-s" />
            <section
              v-if="vote.rationale"
              :class="{ 'mt-10 border-t border-sky-100 pt-6 dark:border-gray-800': vote.comment }">
              <h3 class="mb-3 py-2 text-lg">{{ t('rationale') }}</h3>
              <MarkdownContent :html="vote.rationale" class="text-s" />
            </section>
          </template>
        </div>
        <ModalFooter />
      </div>
    </div>
    <button
      ref="desktopClose"
      type="button"
      :aria-label="t('close')"
      class="absolute top-3 -right-14 hidden size-10 rounded-md bg-fuchsia-50 py-3 text-slate-700 hover:bg-fuchsia-100 sm:block dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-sky-950"
      @click="closeModal">
      <CloseIcon aria-hidden="true" class="mx-auto size-4 rotate-180 stroke-2 pointer-fine:hidden" />
      <span aria-hidden="true" class="hidden text-center text-s leading-4 pointer-fine:block">Esc</span>
    </button>
  </section>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'

import ChevronIcon from '@/assets/icons/chevron.svg?component'
import CloseIcon from '@/assets/icons/close.svg?component'

import { t } from '@/i18n'
import { displayedPageStateId, isPreparing } from '@/router/navigation'
import { closeModal, useModalPanel } from '@/utils/modals'
import { readVisitVote } from '@/utils/page'
import type { VoteResult } from '@/utils/votes'

import MarkdownContent from '@/components/MarkdownContent.vue'
import ModalFooter from '@/components/ModalFooter.vue'
import NetworkError from '@/components/NetworkError.vue'

defineProps<{ vote: VoteResult }>()
const panel = useTemplateRef('panel'),
  desktopClose = useTemplateRef('desktopClose')
const reference = readVisitVote(displayedPageStateId.value)
useModalPanel(
  panel,
  () => {
    const target = desktopClose.value?.getClientRects().length ? desktopClose.value : panel.value
    target?.focus({ preventScroll: true })
  },
  reference ? `[data-vote="${reference.txHash}#${reference.txIndex}"]` : '[data-vote]'
)
</script>
