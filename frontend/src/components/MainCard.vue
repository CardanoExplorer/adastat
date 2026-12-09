<template>
  <VCard class="flex flex-col justify-between border-b-2">
    <div class="flex gap-2 text-right text-xs">
      <slot name="icon">
        <component :is="icon" class="h-9" :class="iconClass" />
      </slot>
      <div class="ml-auto leading-4 text-slate-500 capitalize dark:text-gray-400">{{ t(title) }}</div>
    </div>
    <div class="flex min-h-7 flex-wrap items-end gap-x-2">
      <slot name="desc" />
      <div class="ml-auto text-right text-xl leading-5 font-semibold">
        <slot name="value">{{ value }}</slot>
      </div>
    </div>
  </VCard>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

import { t } from '@/i18n'
import type { I18nKey } from '@/i18n'

import VCard from '@/components/VCard.vue'

defineProps<{ icon?: Component; title: I18nKey; value?: string; iconClass?: string }>()
</script>
