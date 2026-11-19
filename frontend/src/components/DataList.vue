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
            class="bg-sky-50 font-normal text-slate-600 dark:bg-gray-900 dark:text-gray-300"
            :class="index === 0 ? 'sticky left-0 z-4' : 'relative'">
            <div
              class="flex h-14 items-center bg-white p-2 text-left font-sans text-xs capitalize sm:p-3 md:h-16 md:p-4 dark:bg-gray-800"
              :class="{
                'rounded-l-md md:rounded-l-lg': index === 0,
                'rounded-r-md md:rounded-r-lg': index === cols.length - 1,
              }">
              {{ t(col.name) }}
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
import { t } from '@/i18n'
import type { I18nKey } from '@/i18n'

defineProps<{
  caption: I18nKey
  cols: { id: string; name: I18nKey }[]
  rows: Row[]
  uniqueKey: (row: Row) => string
}>()
</script>
