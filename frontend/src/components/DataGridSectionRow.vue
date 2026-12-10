<template>
  <div class="flex min-h-6 items-end justify-between gap-1">
    <div class="relative min-w-min flex-1 overflow-hidden font-sans font-light" :class="hideDots ? 'pr-1' : 'pr-5'">
      <slot name="title">{{ title && t(title) }}</slot>
      <span
        v-if="!hideDots"
        aria-hidden="true"
        class="absolute bottom-1 ml-1 w-full border-b border-dashed opacity-20" />
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { t, type I18nKey } from '@/i18n'

defineProps<{ title?: I18nKey; hideDots?: boolean }>()
</script>
