<template>
  <div
    v-if="bech32"
    class="relative flex w-40 max-w-[30vw] flex-col items-start justify-center gap-1 font-sans"
    :class="{ 'ml-11.5 min-h-9': icon }">
    <PageLink :to="to" class="group max-w-full">
      <component
        :is="icon"
        v-if="icon"
        aria-hidden="true"
        class="absolute inset-y-0 right-full my-auto mr-2.5 size-9 motion-safe:transition-transform motion-safe:group-hover:scale-115" />
      <TextTruncate :text="bech32" :copy="bech32" class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
    </PageLink>
    <PageLink v-if="base16" :to="to" class="max-w-full font-light *:align-baseline *:text-xs">
      <TextTruncate :text="base16" :copy="base16" />
    </PageLink>
  </div>
  <template v-else>–</template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { getHolderIcon } from '@/utils/holder-icons'

import TextTruncate from '@/components/TextTruncate.vue'

const { bech32, base16, balance } = defineProps<{
  bech32?: string | null
  base16?: string | null
  balance?: string | null
}>()
const to = computed(() => ({ name: base16 ? 'account' : 'address', params: { id: bech32 } }))
const icon = computed(() => getHolderIcon(balance))
</script>
