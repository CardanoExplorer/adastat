<template>
  <nav :aria-label="t('page')" class="grid gap-x-5 gap-y-8 text-s sm:px-2 md:px-4">
    <div
      v-if="hasMore || isLoadingMore"
      class="z-1 col-start-1 row-start-1 mx-auto w-fit rounded-md bg-linear-to-l from-cyan-400 to-blue-600 opacity-90 transition-opacity hover:opacity-100 dark:to-blue-400">
      <button
        type="button"
        :disabled="isLoadingMore"
        :aria-busy="isLoadingMore"
        class="group flex h-10 items-center gap-3 rounded-md border border-transparent bg-sky-50 bg-clip-padding px-3 text-blue-500 disabled:cursor-wait dark:bg-gray-900 dark:text-cyan-400"
        @click="emit('more')">
        <SpinnerIcon
          v-if="isLoadingMore"
          class="size-4 animate-spin stroke-2 motion-reduce:animate-none"
          aria-hidden="true" />
        <ShowMoreIcon v-else class="size-4 group-hover:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
        {{ t('show.more') }}
      </button>
    </div>
    <div class="flex items-center justify-between gap-6 md:col-start-1 md:row-start-1">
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
          <b class="text-base font-medium text-sky-500 dark:text-cyan-400">
            {{ formatNumber(page) + (lastPage === page ? '' : ' – ' + formatNumber(lastPage)) }}
          </b>
          {{ '  /  ' + formatNumber(totalPages) }}
        </div>
        <RouterLink
          v-if="lastPage < totalPages"
          :to="routeTo(lastPage + 1)"
          :aria-label="t('page') + ' ' + formatNumber(lastPage + 1)"
          class="rounded-md bg-sky-100 p-2.5 text-gray-400 hover:text-sky-500 dark:bg-gray-800 dark:hover:text-cyan-400">
          <ChevronIcon class="size-4 stroke-2" aria-hidden="true" />
        </RouterLink>
        <div v-else class="rounded-md p-2.5 px-1 opacity-30" aria-hidden="true">
          <ChevronIcon class="size-4 stroke-2" />
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import ChevronIcon from '@/assets/icons/chevron.svg?component'
import ShowMoreIcon from '@/assets/icons/show_more.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import { formatNumber } from '@/utils/formatter'

const {
  page,
  pageCount = 1,
  total,
  limit,
  hasMore = false,
  isLoadingMore = false,
} = defineProps<{
  page: number
  pageCount?: number
  total: number
  limit: number
  hasMore?: boolean
  isLoadingMore?: boolean
}>()
const emit = defineEmits<{ more: [] }>()
const route = useRoute()
const totalPages = computed(() => Math.max(1, Math.ceil(total / limit)))
const lastPage = computed(() => page + pageCount - 1)

function routeTo(page: number) {
  return {
    name: route.name!,
    params: route.params,
    query: { ...route.query, page: page > 1 ? page : undefined },
    hash: route.hash,
  }
}
</script>
