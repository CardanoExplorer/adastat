<template>
  <div
    role="region"
    :aria-label="t(caption)"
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
                class="flex items-center rounded-sm capitalize hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:hover:text-gray-100 dark:focus-visible:outline-cyan-400"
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
            </div>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, rowIndex) of rows"
          :key="uniqueKey(row)"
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
</template>

<script setup lang="ts" generic="Row">
import SortIcon from '@/assets/icons/sort.svg?component'
import SortInactiveIcon from '@/assets/icons/sort_inactive.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { t } from '@/i18n'
import type { I18nKey } from '@/i18n'
import type { SortDir } from '@/utils/settings'

defineProps<{
  caption: I18nKey
  cols: { id: string; name: I18nKey; sort?: boolean }[]
  rows: Row[]
  uniqueKey: (row: Row) => string
  sortKey?: string
  sortDir?: SortDir
  sortHandling?: string
}>()
const emit = defineEmits<{ sort: [key: string] }>()
</script>
