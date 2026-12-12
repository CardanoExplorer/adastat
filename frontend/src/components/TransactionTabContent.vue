<template>
  <PageError v-if="state.rows?.length === 0" scope="inline" :empty-text="t(empty)" />
  <template v-else>
    <slot />
    <DataPagination
      class="mt-8 md:mt-12"
      :has-more="state.cursor?.next"
      more-only
      @more="loadMoreRows(state).catch(console.error)" />
  </template>
</template>

<script setup lang="ts">
import { t, type I18nKey } from '@/i18n'
import { loadMoreRows, type PageState } from '@/utils/page'

import DataPagination from '@/components/DataPagination.vue'
import PageError from '@/components/PageError.vue'

defineProps<{ state: PageState; empty: I18nKey }>()
</script>
