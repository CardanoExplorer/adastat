<template>
  <component
    :is="moreOnly ? 'div' : 'nav'"
    v-if="hasMore || isLoadingMore || !moreOnly"
    :aria-label="moreOnly ? undefined : t('page')"
    :aria-busy="isLoadingRows || isLoadingMore"
    class="grid gap-x-5 gap-y-8 text-s sm:px-2 md:px-4">
    <div
      v-if="hasMore || isLoadingMore"
      class="z-1 col-start-1 row-start-1 mx-auto w-fit rounded-md bg-linear-to-l from-cyan-400 to-blue-600 opacity-90 transition-opacity hover:opacity-100 dark:to-blue-400">
      <button
        type="button"
        :disabled="isLoadingMore || isLoadingRows"
        :aria-busy="isLoadingMore"
        class="group flex h-10 items-center gap-3 rounded-md border border-transparent bg-sky-50 bg-clip-padding px-3 text-blue-500 disabled:cursor-wait dark:bg-gray-900 dark:text-cyan-400"
        @click="emit('more')">
        <SpinnerIcon v-if="isLoadingMore" class="size-4 stroke-2 motion-safe:animate-spin" aria-hidden="true" />
        <ShowMoreIcon v-else class="size-4 motion-safe:group-hover:animate-pulse" aria-hidden="true" />
        {{ t('show.more') }}
      </button>
    </div>
    <div v-if="!moreOnly" class="flex items-center justify-between gap-6 md:col-start-1 md:row-start-1">
      <label class="flex items-center gap-2">
        <span class="leading-none font-light">{{ t('items_per_page') }}</span>
        <span class="relative">
          <select
            :value="limit"
            class="peer h-9 appearance-none rounded-md border border-sky-100 bg-white py-2 pr-6 pl-2 dark:border-gray-800 dark:bg-gray-800"
            @change="emit('limit', Number(($event.target as HTMLSelectElement).value))">
            <option v-for="value in limitList" :key="value" :value="value">{{ formatNumber(value) }}</option>
          </select>
          <SpinnerIcon
            v-if="isLoadingLimit"
            class="pointer-events-none absolute top-3 right-2 size-3 stroke-2 motion-safe:animate-spin"
            aria-hidden="true" />
          <ChevronIcon
            v-else
            class="pointer-events-none absolute top-3 right-2 size-3 scale-x-75 rotate-90 stroke-2 ease-in-out motion-safe:duration-300 motion-safe:peer-open:rotate-270"
            aria-hidden="true" />
        </span>
      </label>
      <div class="flex items-center">
        <component
          :is="isLoadingRows ? 'button' : 'PageLink'"
          v-if="page > 1"
          :to="isLoadingRows ? undefined : routeTo(page - 1)"
          :type="isLoadingRows ? 'button' : undefined"
          :disabled="isLoadingRows"
          :aria-label="t('page') + ' ' + formatNumber(page - 1)"
          class="rounded-md bg-sky-100 p-2.5 text-gray-400 disabled:cursor-wait dark:bg-gray-800"
          :class="{ 'hover:text-sky-500 dark:hover:text-cyan-400': !isLoadingRows }">
          <ChevronIcon class="size-4 rotate-180 stroke-2" aria-hidden="true" />
        </component>
        <div v-else class="rounded-md p-2.5 px-1 opacity-30" aria-hidden="true">
          <ChevronIcon class="size-4 rotate-180 stroke-2" />
        </div>
        <div class="mx-2 whitespace-nowrap" aria-current="page">
          <b class="text-base font-medium text-sky-500 dark:text-cyan-400">
            {{ formatNumber(page) + (lastPage === page ? '' : ' – ' + formatNumber(lastPage)) }}
          </b>
          {{ '  /  ' + formatNumber(totalPages) }}
        </div>
        <component
          :is="isLoadingRows ? 'button' : 'PageLink'"
          v-if="lastPage < totalPages"
          :to="isLoadingRows ? undefined : routeTo(lastPage + 1)"
          :type="isLoadingRows ? 'button' : undefined"
          :disabled="isLoadingRows"
          :aria-label="t('page') + ' ' + formatNumber(lastPage + 1)"
          class="rounded-md bg-sky-100 p-2.5 text-gray-400 disabled:cursor-wait dark:bg-gray-800"
          :class="{ 'hover:text-sky-500 dark:hover:text-cyan-400': !isLoadingRows }">
          <ChevronIcon class="size-4 stroke-2" aria-hidden="true" />
        </component>
        <div v-else class="rounded-md p-2.5 px-1 opacity-30" aria-hidden="true">
          <ChevronIcon class="size-4 stroke-2" />
        </div>
      </div>
    </div>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import ChevronIcon from '@/assets/icons/chevron.svg?component'
import ShowMoreIcon from '@/assets/icons/show_more.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatNumber } from '@/utils/formatter'
import { limitList } from '@/utils/settings'

const {
  page = 1,
  pageCount = 1,
  total,
  limit,
  hasMore = false,
  isLoadingMore = false,
  isLoadingRows = false,
  isLoadingLimit = false,
  moreOnly = false,
} = defineProps<
  {
    pageCount?: number
    hasMore?: boolean
    isLoadingMore?: boolean
    isLoadingRows?: boolean
    isLoadingLimit?: boolean
  } & (
    | { moreOnly?: false; page: number; total: number; limit: number }
    | { moreOnly: true; page?: never; total?: never; limit?: never }
  )
>()
const emit = defineEmits<{ more: []; limit: [value: number] }>()
const { route } = useNavigation()
const totalPages = computed<number>((previous) => {
  if (total !== undefined && limit !== undefined) {
    return isLoadingRows && previous !== undefined ? previous : Math.max(1, Math.ceil(total / limit))
  }
  return 1
})
const lastPage = computed(() => page + pageCount - 1)

const routeTo = (page: number) => {
  return {
    name: route.value.name!,
    params: route.value.params,
    query: { ...route.value.query, page: page > 1 ? page : undefined },
    hash: route.value.hash,
  }
}
</script>
