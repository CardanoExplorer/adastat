<template>
  <div>
    <div v-if="activeFilters.length" class="mb-4 flex flex-wrap items-center gap-2 text-xs">
      <button
        v-for="col in activeFilters"
        :key="col.id"
        type="button"
        :aria-label="t('filters.clear') + ': ' + t(col.name)"
        class="flex min-h-8 items-center gap-2 rounded-full bg-sky-100 px-3 dark:bg-gray-800"
        @click="clearFilter(col.filter.key)">
        {{ t(col.filter.options[col.filter.value]!) }}
        <CloseIcon class="size-3 stroke-2" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex min-h-8 items-center gap-2 px-2 text-sky-600 dark:text-cyan-400"
        @click="clearFilter('')">
        {{ t('filters.clear') }}
      </button>
    </div>
    <div
      ref="tableRegion"
      role="region"
      :aria-label="t(caption)"
      :aria-busy="loading"
      tabindex="0"
      class="-mt-2 -mr-2 scrollbar-thin overflow-x-auto overflow-y-hidden mask-[linear-gradient(to_left,transparent,black_0.7rem,black_100%)] pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:focus-visible:outline-cyan-400">
      <table class="w-full border-separate border-spacing-y-1 pt-2 font-alt text-sm font-light whitespace-nowrap">
        <caption class="sr-only">
          {{
            t(caption)
          }}
        </caption>
        <thead class="whitespace-nowrap select-none" data-table-header>
          <tr>
            <th
              v-for="(col, index) of cols"
              :key="col.id"
              scope="col"
              :aria-sort="col.id === sortKey ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined"
              class="bg-sky-50 dark:bg-gray-900"
              :class="[
                col.id === sortKey ? 'font-semibold' : 'font-normal text-slate-600 dark:text-gray-300',
                index === 0 ? 'sticky left-0 z-4' : 'relative',
              ]">
              <div
                class="flex h-14 items-center bg-white p-2 text-left font-sans text-xs capitalize sm:p-3 md:h-16 md:p-4 dark:bg-gray-800"
                :class="{
                  'rounded-l-md md:rounded-l-lg': index === 0,
                  'rounded-r-md md:rounded-r-lg': index === cols.length - 1,
                }">
                <button
                  v-if="col.sort"
                  type="button"
                  :aria-busy="col.id === sortHandling"
                  class="flex items-center capitalize hover:text-slate-950 dark:hover:text-gray-100"
                  @click="emit('sort', col.id)">
                  {{ t(col.name) }}
                  <span class="ml-1 size-3" aria-hidden="true">
                    <SpinnerIcon v-if="col.id === sortHandling" stroke-width="1.5" class="motion-safe:animate-spin" />
                    <SortInactiveIcon
                      v-else-if="col.id !== sortKey"
                      stroke-width="1.5"
                      class="text-slate-500 dark:text-gray-500" />
                    <SortIcon v-else stroke-width="1.5" :class="{ '-scale-y-100': sortDir === 'asc' }" />
                  </span>
                </button>
                <template v-else>{{ t(col.name) }}</template>
                <span
                  v-if="col.filter"
                  class="relative ml-2 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-sky-500 has-focus-visible:outline-dashed dark:has-focus-visible:outline-cyan-400">
                  <select
                    :data-filter="col.filter.key"
                    :value="col.filter.value"
                    :aria-label="t('filters') + ': ' + t(col.name)"
                    :aria-busy="filterHandling === col.filter.key || filterHandling === 'all'"
                    class="absolute inset-0 w-full cursor-pointer appearance-none bg-white opacity-0 dark:bg-gray-800"
                    @change="emit('filter', col.filter.key, ($event.target as HTMLSelectElement).value)">
                    <option v-for="(name, value) in col.filter.options" :key="value" :value="value">
                      {{ t(name) }}
                    </option>
                  </select>
                  <SpinnerIcon
                    v-if="filterHandling === col.filter.key || filterHandling === 'all'"
                    stroke-width="1.5"
                    class="pointer-events-none size-4 motion-safe:animate-spin"
                    aria-hidden="true" />
                  <FilterIcon
                    v-else
                    class="pointer-events-none size-4"
                    :class="{ 'text-sky-500 dark:text-cyan-400': col.filter.value }"
                    aria-hidden="true" />
                </span>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, rowIndex) of rows"
            :key="uniqueKey(row)"
            :data-first-record="rowIndex === 0 ? '' : undefined"
            class="hover:*:from-fuchsia-100/30 dark:hover:*:from-gray-700/20">
            <td
              v-for="(col, index) of cols"
              :key="col.id"
              class="bg-sky-50 bg-linear-to-r from-100% p-2 sm:p-3 md:p-4 dark:bg-gray-900"
              :class="{
                'sticky left-0 z-4 rounded-l-md md:rounded-l-lg': index === 0,
                'rounded-r-md md:rounded-r-lg': index === cols.length - 1,
                'from-white/60 dark:from-gray-800/30': rowIndex % 2 === 0,
              }">
              <slot :name="col.id" :row="row" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="loading" role="status" class="flex justify-center p-6">
      <SpinnerIcon class="size-6 motion-safe:animate-spin" aria-hidden="true" />
      <span class="sr-only">{{ displayedLocale.loading }}</span>
    </div>
  </div>
</template>

<script setup lang="ts" generic="Row">
import { computed, useTemplateRef } from 'vue'

import CloseIcon from '@/assets/icons/close.svg?component'
import FilterIcon from '@/assets/icons/filter.svg?component'
import SortIcon from '@/assets/icons/sort.svg?component'
import SortInactiveIcon from '@/assets/icons/sort_inactive.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { type I18nKey, displayedLocale, t } from '@/i18n'
import type { SortDir } from '@/utils/settings'

type Column = {
  id: string
  name: I18nKey
  sort?: boolean
  filter?: { key: string; value: string; options: Record<string, I18nKey> }
}

const { cols } = defineProps<{
  caption: I18nKey
  cols: Column[]
  rows: Row[]
  loading?: boolean
  uniqueKey: (row: Row) => string
  sortKey?: string
  sortDir?: SortDir
  sortHandling?: string
  filterHandling?: string
}>()
const emit = defineEmits<{ sort: [key: string]; filter: [key: string, value: string] }>()
const activeFilters = computed(() =>
  cols.filter((col): col is Column & { filter: NonNullable<Column['filter']> } => Boolean(col.filter?.value))
)
const tableRegion = useTemplateRef('tableRegion')
const clearFilter = (key: string) => {
  // The chip disappears immediately; keep keyboard focus on its surviving control.
  const control = Array.from(tableRegion.value?.querySelectorAll('select') ?? []).find(
    (select) => key === '' || select.dataset.filter === key
  )
  control?.focus({ preventScroll: true })
  emit('filter', key, '')
}
</script>
