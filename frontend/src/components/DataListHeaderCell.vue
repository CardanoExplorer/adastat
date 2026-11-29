<template>
  <div
    class="flex h-(--table-header-height) items-center bg-white p-2 text-left font-sans text-xs whitespace-nowrap capitalize sm:p-3 md:p-4 dark:bg-gray-800"
    :class="col.id === sortKey ? 'font-semibold' : 'font-normal text-slate-600 dark:text-gray-300'">
    <component
      :is="sizing ? 'span' : 'button'"
      v-if="col.sort"
      :type="sizing ? undefined : 'button'"
      :data-table-control="sizing ? undefined : `sort-${col.id}`"
      :aria-busy="col.id === sortHandling"
      class="flex items-center capitalize hover:text-slate-950 dark:hover:text-gray-100"
      @click="!sizing && emit('sort', col.id)">
      {{ t(col.name) }}
      <span class="ml-1 size-3" aria-hidden="true">
        <SpinnerIcon v-if="col.id === sortHandling" stroke-width="1.5" class="motion-safe:animate-spin" />
        <SortInactiveIcon v-else-if="col.id !== sortKey" stroke-width="1.5" class="text-slate-500 dark:text-gray-500" />
        <SortIcon v-else stroke-width="1.5" :class="{ '-scale-y-100': sortDir === 'asc' }" />
      </span>
    </component>
    <template v-else>{{ t(col.name) }}</template>
    <span
      v-if="col.filter"
      class="relative ml-2 size-4 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-sky-500 has-focus-visible:outline-dashed dark:has-focus-visible:outline-cyan-400">
      <select
        v-if="!sizing"
        :data-filter="col.filter.key"
        :data-table-control="`filter-${col.filter.key}`"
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
</template>

<script setup lang="ts">
import FilterIcon from '@/assets/icons/filter.svg?component'
import SortIcon from '@/assets/icons/sort.svg?component'
import SortInactiveIcon from '@/assets/icons/sort_inactive.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { type I18nKey, t } from '@/i18n'
import type { SortDir } from '@/utils/settings'

export type DataListColumn = {
  id: string
  name: I18nKey
  sort?: boolean
  filter?: { key: string; value: string; options: Record<string, I18nKey> }
}

defineProps<{
  col: DataListColumn
  sizing?: boolean
  sortKey?: string
  sortDir?: SortDir
  sortHandling?: string
  filterHandling?: string
}>()
const emit = defineEmits<{ sort: [key: string]; filter: [key: string, value: string] }>()
</script>
