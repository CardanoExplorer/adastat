<template>
  <TopModalPanel
    name="vote-details"
    :title="t('comment')"
    :trigger-selector="triggerSelector"
    :initial-scroll-top="details?.scrollTop"
    @scroll="saveScroll">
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
  </TopModalPanel>
</template>

<script setup lang="ts">
import { t } from '@/i18n'
import { displayedPageStateId } from '@/router/navigation'
import { readVisitVote } from '@/utils/page'
import type { VoteResult } from '@/utils/votes'

import MarkdownContent from '@/components/MarkdownContent.vue'
import NetworkError from '@/components/NetworkError.vue'
import TopModalPanel from '@/components/TopModalPanel.vue'

defineProps<{ vote: VoteResult }>()
const { reference, details } = readVisitVote(displayedPageStateId.value) ?? {}
const triggerSelector = reference ? `[data-vote="${reference.txHash}#${reference.txIndex}"]` : '[data-vote]'
const saveScroll = (top: number) => {
  if (details) {
    details.scrollTop = top
  }
}
</script>
