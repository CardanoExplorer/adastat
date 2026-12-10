<template>
  <slot name="header">
    <DataGridSectionHeader v-if="header" :header="header" class="mt-5 mb-3" />
  </slot>
  <div class="font-alt font-medium" v-bind="$attrs">
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { I18nKey } from '@/i18n'

import DataGridSectionHeader from '@/components/DataGridSectionHeader.vue'

defineProps<{ header?: I18nKey }>()
</script>
