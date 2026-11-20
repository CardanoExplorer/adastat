<template>
  <span>
    <template v-for="(part, index) in parts" :key="index">
      <slot v-if="part.startsWith('{') && part.endsWith('}')" :name="part.slice(1, -1)">{{ part }}</slot>
      <template v-else>{{ part }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { type I18nKey, t } from '@/i18n'

const { keypath } = defineProps<{ keypath: I18nKey }>()
const parts = computed(() => t(keypath).split(/(\{\w+\})/))
</script>
