<template>
  <nav :aria-label="t('page')" class="flex items-center justify-between gap-6 text-s sm:px-2 md:px-4">
    <div class="flex items-center gap-2 font-light">
      <span>{{ t('items_per_page') }}</span>
      <span>{{ formatNumber(limit) }}</span>
    </div>
    <div class="flex items-center">
      <RouterLink
        v-if="page > 1"
        :to="routeTo(page - 1)"
        :aria-label="t('page') + ' ' + formatNumber(page - 1)"
        class="rounded-md bg-sky-100 p-2.5 text-gray-400 hover:text-sky-500 dark:bg-gray-800 dark:hover:text-cyan-400">
        <ChevronIcon class="size-4 rotate-180 stroke-2" aria-hidden="true" />
      </RouterLink>
      <div v-else class="rounded-md p-2.5 px-1 opacity-30" aria-hidden="true">
        <ChevronIcon class="size-4 rotate-180 stroke-2" />
      </div>
      <div class="mx-2 whitespace-nowrap" aria-current="page">
        <b class="text-base font-medium text-sky-500 dark:text-cyan-400">{{ formatNumber(page) }}</b>
        {{ '  /  ' + formatNumber(totalPages) }}
      </div>
      <RouterLink
        v-if="page < totalPages"
        :to="routeTo(page + 1)"
        :aria-label="t('page') + ' ' + formatNumber(page + 1)"
        class="rounded-md bg-sky-100 p-2.5 text-gray-400 hover:text-sky-500 dark:bg-gray-800 dark:hover:text-cyan-400">
        <ChevronIcon class="size-4 stroke-2" aria-hidden="true" />
      </RouterLink>
      <div v-else class="rounded-md p-2.5 px-1 opacity-30" aria-hidden="true">
        <ChevronIcon class="size-4 stroke-2" />
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import ChevronIcon from '@/assets/icons/chevron.svg?component'

import { t } from '@/i18n'
import { formatNumber } from '@/utils/formatter'

const { page, total, limit } = defineProps<{ page: number; total: number; limit: number }>()
const route = useRoute()
const totalPages = computed(() => Math.max(1, Math.ceil(total / limit)))

function routeTo(page: number) {
  return {
    name: route.name!,
    params: route.params,
    query: { ...route.query, page: page > 1 ? page : undefined },
    hash: route.hash,
  }
}
</script>
