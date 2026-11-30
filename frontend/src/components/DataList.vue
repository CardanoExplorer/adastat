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
      class="-mt-2 -mr-2 grid grid-cols-[minmax(0,1fr)] [--table-header-height:--spacing(14)] motion-safe:data-moving-columns:animate-table-columns md:[--table-header-height:--spacing(16)]">
      <!-- The space above the header matches the native table and fits the expanded handle. -->
      <div
        ref="headerRegion"
        data-table-header
        role="group"
        :aria-label="t(caption)"
        tabindex="0"
        class="sticky top-(--app-header-height) z-5 col-start-1 row-start-1 min-w-0 scrollbar-none self-start overflow-x-auto overflow-y-hidden bg-sky-50 mask-[linear-gradient(to_left,transparent,black_0.7rem,black_100%)] pt-3 pr-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-500 focus-visible:*:relative focus-visible:*:-z-1 dark:bg-gray-900 dark:focus-visible:outline-cyan-400 print:hidden">
        <!-- Keep the pinned first column below the strip's inset keyboard focus outline. -->
        <div ref="headerRow" class="grid w-max auto-cols-max grid-flow-col select-none">
          <div
            v-for="col of orderedCols"
            :id="`${id}-col-${col.id}`"
            :key="col.id"
            :style="col.moveStyle"
            :aria-hidden="cols.length === 1 && !col.sort && !col.filter ? true : undefined"
            class="group/drag relative bg-sky-50 first:sticky first:left-0 first:z-4 dark:bg-gray-900 first:[&>div]:rounded-l-md last:[&>div]:rounded-r-md md:first:[&>div]:rounded-l-lg md:last:[&>div]:rounded-r-lg">
            <DataListHeaderCell
              :ref="(cell) => columnDnd.registerDropZone(col.id, (cell as ComponentPublicInstance | null)?.$el)"
              :class="columnDnd.getDropZoneClass(col.id)"
              :col="col"
              :sort-key="sortKey"
              :sort-dir="sortDir"
              :sort-handling="sortHandling"
              :filter-handling="filterHandling"
              @sort="emit('sort', $event)"
              @filter="(key, value) => emit('filter', key, value)" />
            <DragButton
              v-if="cols.length > 1"
              v-bind="columnDnd.getDragHandleProps(col.id)"
              active
              :data-table-control="`move-${col.id}`"
              :aria-label="t(col.name) + '. ' + t('tabs.reorder.hint')" />
          </div>
        </div>
      </div>
      <div
        ref="tableRegion"
        data-table-scroll
        tabindex="-1"
        class="col-start-1 row-start-1 min-w-0 scrollbar-thin self-start overflow-x-auto overflow-y-hidden mask-[linear-gradient(to_left,transparent,black_0.7rem,black_100%)] pr-2 after:block after:w-(--table-width) has-[td:not(:first-child):focus-within]:scroll-pl-(--table-pinned-width)">
        <table
          data-table-header-anchor
          class="w-full border-separate border-spacing-y-1 pt-2 font-alt text-sm font-light whitespace-nowrap">
          <caption class="sr-only">
            {{
              t(caption)
            }}
          </caption>
          <thead class="pointer-events-none select-none">
            <tr ref="sizingRow">
              <th
                v-for="col of orderedCols"
                :key="col.id"
                scope="col"
                :aria-label="t(col.name)"
                :aria-owns="cols.length > 1 || col.sort || col.filter ? `${id}-col-${col.id}` : undefined"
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
          <!-- TransitionGroup detects row moves from CSS even when enter and leave are disabled. -->
          <TransitionGroup
            tag="tbody"
            :css="animateTableRows"
            enter-active-class="ease-in-out motion-safe:duration-500 motion-safe:starting:-translate-y-full"
            move-class="ease-in-out motion-safe:duration-500"
            leave-active-class="hidden"
            :class="{ '*:transition-none!': !animateTableRows }"
            class="**:focus-visible:scroll-mt-[calc(var(--table-header-height)+--spacing(3)-var(--table-header-overlap,0px)+0.5rem)]">
            <tr
              v-for="(row, rowIndex) of rows"
              :key="uniqueKey(row)"
              :data-first-record="rowIndex === 0 ? '' : undefined"
              class="hover:*:from-fuchsia-100/30 dark:hover:*:from-gray-700/20">
              <td
                v-for="(col, index) of orderedCols"
                :key="col.id"
                :style="col.moveStyle"
                class="bg-sky-50 bg-linear-to-r from-100% p-2 align-top sm:p-3 md:p-4 dark:bg-gray-900"
                :class="{
                  'sticky left-0 z-4 rounded-l-md md:rounded-l-lg': index === 0,
                  'rounded-r-md md:rounded-r-lg': index === cols.length - 1,
                  'from-white/60 dark:from-gray-800/30': rowIndex % 2 === firstStripedIndex,
                }">
                <slot :name="col.id" :row="row" />
              </td>
            </tr>
          </TransitionGroup>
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
import {
  computed,
  nextTick,
  onBeforeUpdate,
  onMounted,
  onUnmounted,
  ref,
  useId,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'

import CloseIcon from '@/assets/icons/close.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { type I18nKey, displayedLocale, t } from '@/i18n'
import { useDragAndDrop } from '@/utils/dnd'
import { animateTableRows } from '@/utils/page-updates'
import { type SortDir, getOrderedIds, reorderIds } from '@/utils/settings'
import { bindTableScroll, columnMoveStyle } from '@/utils/table-scroll'

import DataListHeaderCell, { type DataListColumn } from '@/components/DataListHeaderCell.vue'
import DragButton from '@/components/DragButton.vue'

const { cols, rows, sortKey, uniqueKey, view } = defineProps<{
  view: string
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
const firstStripedIndex = ref(0)
watch(
  () => rows.map(uniqueKey),
  (keys, previousKeys) => {
    const previousStripes = new Map(previousKeys.map((key, index) => [key, index % 2 === firstStripedIndex.value]))
    const wouldRecolor = keys.some((key, index) => {
      const wasStriped = previousStripes.get(key)
      return wasStriped !== undefined && wasStriped !== (index % 2 === 0)
    })
    firstStripedIndex.value = wouldRecolor ? 1 : 0
  }
)
const activeFilters = computed(() =>
  cols.filter((col): col is DataListColumn & { filter: NonNullable<DataListColumn['filter']> } =>
    Boolean(col.filter?.value)
  )
)
const id = useId()
const tableRegion = useTemplateRef('tableRegion')
const headerRegion = useTemplateRef<HTMLDivElement>('headerRegion')
const headerRow = useTemplateRef('headerRow')
const sizingRow = useTemplateRef('sizingRow')

let tableScroll: ReturnType<typeof bindTableScroll> | undefined
const columnIds = computed<string[]>((previous) => {
  // A live refresh can replace filter props while the user is dragging the same columns.
  if (previous?.length === cols.length && cols.every((col, index) => col.id === previous[index])) {
    return previous
  }
  return cols.map((col) => col.id)
})
const columnOrder = computed(() => getOrderedIds(`${view}.cols`, columnIds.value))
const orderedCols = computed(() => {
  const byId = new Map(cols.map((col) => [col.id, col]))
  return columnOrder.value.map((id, index) => ({ ...byId.get(id)!, moveStyle: columnMoveStyle(index) }))
})
let playColumnMove: (() => void) | undefined
const columnDnd = useDragAndDrop({
  scrollContainer: headerRegion,
  ids: () => columnOrder.value,
  pinnedFirst: true,
  onReorder: (from, to) => {
    playColumnMove = tableScroll?.captureColumnMove()
    reorderIds(`${view}.cols`, columnIds.value, from, to)
  },
  reveal: (handle) => {
    if (playColumnMove) {
      tableScroll?.layout()
    }
    tableScroll?.revealControl(handle)
    playColumnMove?.()
    playColumnMove = undefined
  },
})
onMounted(() => {
  tableScroll = bindTableScroll(
    tableRegion.value!,
    headerRegion.value!,
    headerRow.value!,
    sizingRow.value!,
    () => sortKey
  )
})
onBeforeUpdate(() => {
  if (!playColumnMove) {
    const position = tableScroll?.captureControl()
    // Let TransitionGroup measure the row moves before correcting horizontal scroll.
    nextTick(() => tableScroll?.afterUpdate(position))
  }
})
watch(columnIds, () => tableScroll?.observeColumns(), { flush: 'post' })
onUnmounted(() => tableScroll?.stop())

const clearFilter = (key: string) => {
  // The chip disappears immediately; keep keyboard focus on its surviving control.
  const control = Array.from(headerRegion.value?.querySelectorAll('select') ?? []).find(
    (select) => key === '' || select.dataset.filter === key
  )
  control?.focus({ preventScroll: true })
  emit('filter', key, '')
}
</script>
