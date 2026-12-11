<template>
  <PageLink
    :to="{ name: 'token', params: { id: token.fingerprint } }"
    class="flex w-max max-w-52 gap-2.5 font-sans md:max-w-60">
    <div class="relative mt-0.5 size-10 shrink-0">
      <VImg
        :src="token.image"
        alt=""
        class="size-full rounded [&>svg]:size-full"
        :class="{ 'opacity-50': token.genuine === false }" />
      <div
        v-if="token.genuine === false"
        :title="t('scam.desc')"
        class="absolute inset-0 flex items-center justify-center">
        <small
          class="-rotate-4 rounded-xs bg-red-600 px-0.5 text-center text-[0.625rem]/2.5 font-medium wrap-anywhere text-white"
          >{{ t('scam.likely') }}</small
        >
      </div>
    </div>
    <div class="min-w-0">
      <TextTruncate
        :text="name || token.asset_name_hex || token.fingerprint"
        :tail-length="name ? 0 : 6"
        :copy="token.fingerprint"
        class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
      <div v-if="token.ticker" :title="token.ticker" class="mt-1.5 truncate text-xs">{{ token.ticker }}</div>
    </div>
  </PageLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import type { TokenInfo } from '@/utils/tokens'

import TextTruncate from '@/components/TextTruncate.vue'
import VImg from '@/components/VImg.vue'

const { token } = defineProps<{ token: TokenInfo }>()
const name = computed(() => token.name?.trim() || token.asset_name?.trim())
</script>
