<template>
  <div class="group/result mb-4 flex w-fit max-w-full items-start gap-2">
    <PageLink
      :to="{ name: searchRoutes[type], params: { id: item.id } }"
      class="group/link flex min-w-0 gap-2.5 rounded font-sans"
      :class="{ 'max-w-52 md:max-w-60': !holder }">
      <div v-if="epoch !== undefined" class="mt-0.5 size-10 shrink-0 overflow-hidden rounded-md">
        <img :src="getEpochImage(epoch)" alt="" class="size-12" />
      </div>
      <div
        v-else-if="artwork"
        class="relative size-10 shrink-0"
        :class="{ 'my-0.5': type === 'pools', 'mt-0.5': type === 'tokens' }">
        <VImg
          :src="item.image"
          alt=""
          class="size-full rounded-md [&>svg]:size-full"
          :class="{ 'opacity-50': item.scam }" />
        <div v-if="item.scam" :title="t('scam.desc')" class="absolute inset-0 flex items-center justify-center">
          <small
            class="-rotate-4 rounded-xs bg-red-600 px-0.5 text-center text-[0.625rem]/2.5 font-medium wrap-anywhere text-white"
            >{{ t('scam.likely') }}</small
          >
        </div>
      </div>
      <component
        v-else-if="icon"
        :is="icon"
        aria-hidden="true"
        class="shrink-0"
        :class="
          holder
            ? 'my-auto size-9 motion-safe:transition-transform motion-safe:group-hover/link:scale-115'
            : 'mt-0.5 size-10'
        "
        :stroke-width="holder ? undefined : 0.5" />
      <div class="min-w-0" :class="{ 'w-40 max-w-[30vw]': holder }">
        <TextTruncate
          :text="title"
          :tail-length="title === identifier ? 6 : 0"
          class="text-sky-500 *:underline dark:text-cyan-400"
          :class="{
            'mb-1.5 font-medium': epoch !== undefined || artwork,
            'mb-1': epoch === undefined && !artwork,
            'font-medium': holder,
          }" />
        <div v-if="detail">
          <TextTruncate v-if="holder" :text="detail" class="text-xs font-light" />
          <span
            v-else
            class="block truncate"
            :title="detail"
            :class="{
              'text-xs font-light': epoch !== undefined,
              'text-xs uppercase': type === 'pools',
              'mb-0.5 text-xs': type === 'tokens',
            }"
            >{{ detail }}</span
          >
        </div>
      </div>
    </PageLink>
    <span
      v-if="badge"
      class="flex h-4.5 shrink-0 items-center rounded bg-sky-100 px-1.5 text-[0.625rem] dark:bg-gray-800">
      {{ t(categoryLabel(type)) }}
    </span>
    <div
      v-if="item.copy"
      class="flex flex-col text-blue-500 *:size-5 *:p-0.5 dark:text-sky-400 pointer-coarse:flex-row pointer-coarse:*:size-6 pointer-coarse:*:p-1 pointer-fine:opacity-0 pointer-fine:group-focus-within/result:opacity-100 pointer-fine:group-hover/result:opacity-100">
      <CopyToClipboard :text="item.copy" :aria-description="item.copy" />
      <CopyToClipboard v-if="type === 'accounts' && item.detail" :text="item.detail" :aria-description="item.detail" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import BlockIcon from '@/assets/icons/blocks.svg?component'
import CrabIcon from '@/assets/icons/crab.svg?component'
import DolphinIcon from '@/assets/icons/dolphin.svg?component'
import FishIcon from '@/assets/icons/fish.svg?component'
import GovActionIcon from '@/assets/icons/menu_actions.svg?component'
import OctopusIcon from '@/assets/icons/octopus.svg?component'
import PolicyIcon from '@/assets/icons/script.svg?component'
import SharkIcon from '@/assets/icons/shark.svg?component'
import ShrimpIcon from '@/assets/icons/shrimp.svg?component'
import SquidIcon from '@/assets/icons/squid.svg?component'
import StingrayIcon from '@/assets/icons/stingray.svg?component'
import TransactionIcon from '@/assets/icons/wallet_swap.svg?component'
import WhaleIcon from '@/assets/icons/whale.svg?component'

import { t } from '@/i18n'
import { getEpochImage, getEpochName } from '@/utils/epochs'
import { formatNumber } from '@/utils/formatter'
import { categoryLabel, searchRoutes, type SearchCategory, type SearchResult } from '@/utils/search'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import VImg from '@/components/VImg.vue'

const { type, item } = defineProps<{ type: SearchCategory; item: SearchResult; badge?: boolean }>()
const holder = computed(() => type === 'accounts' || type === 'addresses')
const artwork = computed(() => type === 'tokens' || type === 'pools' || type === 'dreps')
const identifier = computed(() => item.identifier || item.copy || String(item.id))
const epoch = computed(() => (type === 'epochs' && typeof item.id === 'number' ? item.id : undefined))
const title = computed(() => {
  if (epoch.value !== undefined) {
    return formatNumber(epoch.value)
  }
  if (type === 'dreps' && item.id === 'drep_always_abstain') {
    return t('always_abstain')
  }
  if (type === 'dreps' && item.id === 'drep_always_no_confidence') {
    return t('always_no_confidence')
  }
  return item.title || identifier.value
})
const detail = computed(() => {
  if (epoch.value !== undefined) {
    return t(`epoch.phase.${getEpochName(epoch.value)}`)
  }
  if (type === 'blocks') {
    return typeof item.id === 'number' ? formatNumber(item.id) : t('block.genesis')
  }
  return item.detail
})
const icons = { blocks: BlockIcon, policies: PolicyIcon, transactions: TransactionIcon, gov_actions: GovActionIcon }
const holderIcons = [
  ShrimpIcon,
  CrabIcon,
  FishIcon,
  SquidIcon,
  OctopusIcon,
  StingrayIcon,
  DolphinIcon,
  SharkIcon,
  WhaleIcon,
]
const icon = computed(() => {
  if (holder.value) {
    if (item.balance != null) {
      const ada = BigInt(item.balance) / 1_000_000n
      return holderIcons[ada > 0n ? Math.min(ada.toString().length, holderIcons.length - 1) : 0]
    }
  } else if (type === 'blocks' || type === 'policies' || type === 'transactions' || type === 'gov_actions') {
    return icons[type]
  }
  return undefined
})
</script>
