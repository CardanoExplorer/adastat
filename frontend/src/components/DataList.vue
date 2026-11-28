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
      data-table-list
      role="region"
      :aria-label="t(caption)"
      :aria-busy="loading"
      class="-mt-2 -mr-2 grid grid-cols-[minmax(0,1fr)] [--table-header-height:--spacing(14)] md:[--table-header-height:--spacing(16)]">
      <!-- Match the table's top padding and border spacing before the header sticks. -->
      <div
        ref="headerRegion"
        data-table-header
        role="group"
        :aria-label="t(caption)"
        tabindex="0"
        class="sticky top-(--app-header-height) z-5 col-start-1 row-start-1 mt-3 min-w-0 scrollbar-none self-start overflow-x-auto overflow-y-hidden mask-[linear-gradient(to_left,transparent,black_0.7rem,black_100%)] pr-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-500 focus-visible:*:relative focus-visible:*:-z-1 dark:focus-visible:outline-cyan-400 print:hidden"
        @scroll.passive="syncScroll($event, tableRegion)">
        <!-- Keep the pinned first column below the strip's inset keyboard focus outline. -->
        <div ref="headerRow" class="grid w-max auto-cols-max grid-flow-col select-none">
          <div
            v-for="(col, index) of cols"
            :id="`${id}-col-${index}`"
            :key="col.id"
            :aria-hidden="col.sort || col.filter ? undefined : true"
            class="bg-sky-50 first:sticky first:left-0 first:z-4 first:*:rounded-l-md last:*:rounded-r-md md:first:*:rounded-l-lg md:last:*:rounded-r-lg dark:bg-gray-900">
            <DataListHeaderCell
              :col="col"
              :sort-key="sortKey"
              :sort-dir="sortDir"
              :sort-handling="sortHandling"
              :filter-handling="filterHandling"
              @sort="emit('sort', $event)"
              @filter="(key, value) => emit('filter', key, value)" />
          </div>
        </div>
      </div>
      <div
        ref="tableRegion"
        tabindex="-1"
        class="col-start-1 row-start-1 min-w-0 scrollbar-thin self-start overflow-x-auto overflow-y-hidden mask-[linear-gradient(to_left,transparent,black_0.7rem,black_100%)] pr-2"
        @scroll.passive="syncScroll($event, headerRegion)">
        <table class="w-full border-separate border-spacing-y-1 pt-2 font-alt text-sm font-light whitespace-nowrap">
          <caption class="sr-only">
            {{
              t(caption)
            }}
          </caption>
          <thead data-table-header-anchor class="pointer-events-none select-none">
            <tr ref="sizingRow">
              <th
                v-for="(col, index) of cols"
                :key="col.id"
                scope="col"
                :aria-label="t(col.name)"
                :aria-owns="col.sort || col.filter ? `${id}-col-${index}` : undefined"
                :aria-sort="col.id === sortKey ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined"
                class="print:first:sticky print:first:left-0 print:first:z-4">
                <DataListHeaderCell
                  :col="col"
                  :sort-key="sortKey"
                  :sort-dir="sortDir"
                  :sort-handling="sortHandling"
                  :filter-handling="filterHandling"
                  sizing
                  aria-hidden="true"
                  class="invisible print:visible" />
              </th>
            </tr>
          </thead>
          <tbody
            class="**:focus-visible:scroll-mt-[calc(var(--table-header-height)-var(--table-header-overlap,0px)+0.5rem)]">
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
    </div>
    <div v-if="loading" role="status" class="flex justify-center p-6">
      <SpinnerIcon class="size-6 motion-safe:animate-spin" aria-hidden="true" />
      <span class="sr-only">{{ displayedLocale.loading }}</span>
    </div>
  </div>
</template>

<script setup lang="ts" generic="Row">
import { computed, useId, useTemplateRef, watch } from 'vue'

import CloseIcon from '@/assets/icons/close.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { type I18nKey, displayedLocale, t } from '@/i18n'
import type { SortDir } from '@/utils/settings'

import DataListHeaderCell, { type DataListColumn } from '@/components/DataListHeaderCell.vue'

const { cols } = defineProps<{
  caption: I18nKey
  cols: DataListColumn[]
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
  cols.filter((col): col is DataListColumn & { filter: NonNullable<DataListColumn['filter']> } =>
    Boolean(col.filter?.value)
  )
)
const id = useId()
const tableRegion = useTemplateRef('tableRegion')
const headerRegion = useTemplateRef('headerRegion')
const headerRow = useTemplateRef('headerRow')
const sizingRow = useTemplateRef('sizingRow')

const pendingScrollLeft = new WeakMap<HTMLElement, number>()
const setScrollLeft = (target: HTMLElement, left: number) => {
  if (target.scrollLeft !== left) {
    target.scrollLeft = left
    pendingScrollLeft.set(target, target.scrollLeft)
  }
}

const syncScroll = (event: Event, other: HTMLElement | null) => {
  const source = event.currentTarget as HTMLElement,
    left = source.scrollLeft,
    pending = pendingScrollLeft.get(source)
  pendingScrollLeft.delete(source)
  // A scroll event from our own write can arrive after the user's gesture has moved on.
  if (other && left !== pending) {
    setScrollLeft(other, left)
  }
}

watch(
  [sizingRow, () => cols.map((col) => col.id)],
  ([row, ids], _previous, onCleanup) => {
    const grid = headerRow.value,
      strip = headerRegion.value,
      region = tableRegion.value
    if (row && grid && strip && region) {
      // Only the native table participates in column sizing, including when it has no rows.
      const widths = new Map<string, number>()
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.target === region) {
            // The sticky strip stops at the table, above its horizontal scrollbar.
            strip.style.marginBottom = `${entry.borderBoxSize[0]!.blockSize - entry.contentBoxSize[0]!.blockSize}px`
          } else {
            const cell = entry.target as HTMLTableCellElement
            widths.set(ids[cell.cellIndex]!, entry.borderBoxSize[0]!.inlineSize)
          }
        }
        if (widths.size === ids.length) {
          const tracks = ids.map((key) => `${widths.get(key)}px`)
          grid.style.gridTemplateColumns = tracks.join(' ')
          // Keyboard focus in the scrolled header must clear the pinned first column.
          strip.style.scrollPaddingLeft = tracks[0] ?? ''
          setScrollLeft(strip, region.scrollLeft)
        }
      })
      for (const cell of row.cells) {
        observer.observe(cell, { box: 'border-box' })
      }
      observer.observe(region, { box: 'border-box' })
      onCleanup(() => observer.disconnect())
    }
  },
  { flush: 'post' }
)

const clearFilter = (key: string) => {
  // The chip disappears immediately; keep keyboard focus on its surviving control.
  const control = Array.from(headerRegion.value?.querySelectorAll('select') ?? []).find(
    (select) => key === '' || select.dataset.filter === key
  )
  control?.focus({ preventScroll: true })
  emit('filter', key, '')
}
</script>
