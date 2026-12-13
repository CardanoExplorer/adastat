<template>
  <template v-if="url">
    <component
      :is="href ? 'a' : 'span'"
      :href="href"
      :target="href ? '_blank' : undefined"
      :rel="href ? 'noopener noreferrer' : undefined"
      :title="url"
      class="mb-1 block w-72 max-w-[30vw] truncate font-medium"
      :class="{ 'text-sky-500 underline dark:text-cyan-400': href }">
      {{ url }}
    </component>
    <div v-if="hash" class="w-40 max-w-[30vw] text-xs font-light">
      <TextTruncate :text="hash" :copy="hash" />
    </div>
  </template>
  <template v-else>–</template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { resolveMetadataUrl } from '@/utils/url'

import TextTruncate from '@/components/TextTruncate.vue'

const { url, hash } = defineProps<{ url: string | null; hash: string | null }>()
const href = computed(() => resolveMetadataUrl(url))
</script>
