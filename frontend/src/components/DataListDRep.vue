<template>
  <PageLink
    v-if="bech32"
    :to="{ name: 'drep', params: { id: bech32 } }"
    class="flex w-max max-w-52 items-start gap-2.5 font-sans md:max-w-60">
    <VImg :src="getDRepImage(bech32)" alt="" class="my-0.5 size-10 rounded-md [&>svg]:size-full" />
    <TextTruncate
      :text="label"
      :tail-length="label === bech32 ? 6 : 0"
      :copy="bech32"
      class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
  </PageLink>
  <div v-else class="flex"><slot>–</slot></div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { getDRepImage, getDRepName } from '@/utils/dreps'

import TextTruncate from '@/components/TextTruncate.vue'
import VImg from '@/components/VImg.vue'

const { bech32, name } = defineProps<{ bech32?: string | null; name?: string | null }>()
const label = computed(() => (bech32 ? getDRepName(bech32, name) : ''))
</script>
