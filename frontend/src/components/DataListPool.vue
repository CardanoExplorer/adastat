<template>
  <PageLink
    v-if="pool"
    :to="{ name: 'pool', params: { id: pool.hash } }"
    :class="{ 'max-sm:w-full max-sm:gap-1.5 max-sm:text-s/5': compact }"
    class="flex w-max max-w-52 gap-2.5 font-sans md:max-w-60">
    <VImg
      :src="`/images/pools/${pool.bech32}.webp`"
      alt=""
      :class="{ 'max-sm:size-6': compact }"
      class="my-0.5 size-10 rounded-md" />
    <div class="min-w-0 font-medium">
      <TextTruncate
        :text="pool.name"
        :tail-length="pool.name === pool.bech32 ? 6 : 0"
        :copy="pool.bech32"
        class="text-sky-500 *:underline dark:text-cyan-400" />
      <div v-if="pool.ticker" class="mt-1 font-normal uppercase">
        <span class="text-xs">{{ pool.ticker }}</span>
      </div>
    </div>
  </PageLink>
  <div v-else-if="leader?.[0]" class="flex w-max max-w-52 gap-2.5 font-sans md:max-w-60">
    <IOGLogoIcon aria-hidden="true" class="my-0.5 size-10 shrink-0" />
    <div class="min-w-0 font-medium">
      <div class="truncate text-rose-700 dark:text-rose-400">{{ leader[0] }}</div>
      <div v-if="leader[1]" class="mt-1 font-normal">
        <span class="text-xs">{{ leader[1] }}</span>
      </div>
    </div>
  </div>
  <template v-else>–</template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import IOGLogoIcon from '@/assets/images/iog.svg?component'

import TextTruncate from '@/components/TextTruncate.vue'
import VImg from '@/components/VImg.vue'

const { hash, bech32, name, ticker, compact } = defineProps<{
  hash: string | null
  bech32: string | null
  name: string | null
  ticker: string | null
  compact?: boolean
}>()
const pool = computed(() =>
  hash && bech32 ? { hash, bech32, name: name?.trim() || bech32, ticker: ticker?.trim() } : null
)
const leader = computed(() => name?.split('-', 2))
</script>
