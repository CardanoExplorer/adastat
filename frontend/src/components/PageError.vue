<template>
  <div
    :data-page-error="fullPage && code !== undefined ? '' : undefined"
    :role="code === undefined ? 'status' : 'alert'"
    :class="code !== undefined && (fullPage ? 'py-10' : 'mt-4 text-sm')">
    <Teleport v-if="noIndex" to="head">
      <meta name="robots" content="noindex" />
    </Teleport>
    <template v-if="code !== undefined">
      <component :is="fullPage ? 'h1' : 'p'" :class="fullPage ? 'text-2xl font-medium' : 'font-medium'">
        {{ title }}
      </component>
      <p class="mt-2 text-slate-500 dark:text-gray-400">{{ code }}</p>
    </template>
    <p v-else class="px-4 py-8 text-sm text-slate-500 dark:text-gray-400">{{ emptyText ?? t('search.not_found') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'

const {
  code,
  scope = 'page',
  emptyText,
} = defineProps<{
  code?: number
  scope?: 'page' | 'list' | 'inline'
  emptyText?: string
}>()
const fullPage = computed(() => scope === 'page')
const noIndex = computed(() => (fullPage.value && code === 404) || (scope === 'list' && code === undefined))
const title = computed(() =>
  code === 404 ? t(fullPage.value ? 'page.not_found' : 'search.not_found') : t('data.load_failed')
)
</script>
