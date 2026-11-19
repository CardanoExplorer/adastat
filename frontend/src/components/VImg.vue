<template>
  <div class="flex shrink-0 items-center justify-center overflow-hidden">
    <img
      v-if="url && !failed"
      :key="url"
      :src="url"
      :alt="alt"
      loading="lazy"
      class="max-h-full max-w-full object-contain"
      :class="{ 'size-full bg-sky-100 motion-safe:animate-pulse dark:bg-gray-800': loading }"
      @load="settle"
      @error="settle" />
    <component
      :is="failed ? ImageErrorIcon : ImageNoIcon"
      v-else
      aria-hidden="true"
      class="size-16 stroke-[0.5] opacity-50" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import ImageErrorIcon from '@/assets/icons/img_error.svg?component'
import ImageNoIcon from '@/assets/icons/no_img.svg?component'

import { resolveMetadataUrl } from '@/utils/url'

const { src, alt } = defineProps<{ src: string | null | undefined; alt: string }>()
const url = computed(() => {
  const value = src?.trim()
  // Inline images remain image sources only; metadata links still require HTTP(S).
  return value && /^data:image\/[a-z0-9.+-]+[;,]/i.test(value) ? value : resolveMetadataUrl(value)
})
const loading = ref(false),
  failed = ref(false)
const settle = (event: Event) => {
  if ((event.currentTarget as HTMLImageElement).getAttribute('src') === url.value) {
    loading.value = false
    failed.value = event.type === 'error'
  }
}
watch(
  url,
  () => {
    loading.value = Boolean(url.value)
    failed.value = false
  },
  { immediate: true }
)
</script>
