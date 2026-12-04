<template>
  <section v-for="(row, index) in rows" :key="row.policy" class="pt-6 text-s" :data-nft-policy="row.policy">
    <h2 class="mb-2 text-sm font-medium">
      <span class="mr-2 font-light opacity-80">#{{ formatNumber(index + 1) }}</span>
      {{ t('policy.nft') }}
    </h2>
    <div class="mb-2 flex items-center gap-2 text-xs text-slate-500 dark:text-gray-300">
      <span class="min-w-0 font-alt wrap-anywhere">{{ row.policy }}</span>
      <CopyToClipboard :text="row.policy" class="size-7 p-1 text-blue-500 dark:text-sky-400" />
    </div>
    <p class="mb-3 text-xs text-slate-500 dark:text-gray-400">
      {{ t('account') }}: {{ formatNumber(BigInt(row.token_count)) }} {{ t('nfts') }} · {{ t('total') }}:
      {{ formatNumber(BigInt(row.total_token_count)) }}
    </p>
    <div
      :ref="(element) => restoreScroll(element as HTMLElement | null, row)"
      data-nft-strip
      tabindex="0"
      role="region"
      :aria-label="`${t('nfts')} ${row.policy}`"
      class="flex scrollbar-thin gap-1 overflow-x-auto rounded-md"
      @scroll.passive="getNftCollectionView(row).scrollLeft = ($event.target as HTMLElement).scrollLeft">
      <article
        v-for="(token, tokenIndex) in row.tokens.rows"
        :key="token.asset_name_hex"
        :data-first-record="index === 0 && tokenIndex === 0 ? '' : undefined"
        class="w-60 shrink-0 rounded-2xl p-2 text-center hover:bg-white sm:p-2.5 md:p-3 dark:hover:bg-gray-800">
        <VImg
          :src="token.image"
          :alt="tokenName(token)"
          class="aspect-square rounded-xl bg-white/60 dark:bg-gray-800/30" />
        <div class="mt-2 line-clamp-2 wrap-anywhere opacity-70" :title="tokenName(token)">{{ tokenName(token) }}</div>
      </article>
      <div v-if="row.tokens.cursor?.next" class="w-60 shrink-0 p-2 sm:p-2.5 md:p-3">
        <div
          class="grid aspect-square place-content-center gap-2 rounded-xl bg-white/60 p-3 text-center dark:bg-gray-800/30">
          <button
            type="button"
            :disabled="getNftCollectionView(row).loading || loading"
            :aria-busy="getNftCollectionView(row).loading"
            class="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-sm disabled:cursor-wait disabled:opacity-60 dark:bg-gray-800"
            @click="emit('more', row)">
            <SpinnerIcon
              v-if="getNftCollectionView(row).loading"
              aria-hidden="true"
              class="size-4 stroke-2 motion-safe:animate-spin" />
            {{ t('show.more') }}
          </button>
          <PageError
            v-if="getNftCollectionView(row).errorCode"
            :code="getNftCollectionView(row).errorCode"
            scope="inline" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { nextTick } from 'vue'

import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import { type AccountNft, type AccountNftCollection, getNftCollectionView } from '@/utils/accounts'
import { formatNumber } from '@/utils/formatter'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import PageError from '@/components/PageError.vue'
import VImg from '@/components/VImg.vue'

defineProps<{ rows: AccountNftCollection[]; loading?: boolean }>()
const emit = defineEmits<{ more: [row: AccountNftCollection] }>()
const tokenName = (token: AccountNft) => token.name || token.asset_name || token.fingerprint
const mountedStrips = new WeakMap<HTMLElement, boolean>()
const restoreScroll = (element: HTMLElement | null, row: AccountNftCollection) => {
  if (element) {
    if (mountedStrips.get(element)) {
      // Replacing rows leaves horizontal scrolling to the browser as well.
      getNftCollectionView(row).scrollLeft = element.scrollLeft
    } else if (!mountedStrips.has(element)) {
      mountedStrips.set(element, false)
      // A ref can run before its tab panel is inserted and laid out.
      void nextTick(() => {
        if (element.isConnected) {
          element.scrollLeft = getNftCollectionView(row).scrollLeft
          mountedStrips.set(element, true)
        }
      })
    }
  }
}
</script>
