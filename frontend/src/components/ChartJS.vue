<template>
  <div class="relative isolate min-w-0">
    <div class="absolute inset-0 -z-1">
      <canvas
        v-if="config"
        ref="canvas"
        role="img"
        :aria-label="label"
        :aria-describedby="tooltip ? tooltipId : undefined"
        :tabindex="interactive ? 0 : undefined"
        class="border-slate-200 text-slate-500 dark:border-gray-800 dark:text-gray-400"
        @focus="onFocus"
        @blur="dismissTooltip"
        @keydown.left.prevent="stepPoint(-1)"
        @keydown.right.prevent="stepPoint(1)" />
    </div>
    <slot />

    <template v-if="outerLabels.length">
      <svg aria-hidden="true" class="pointer-events-none absolute inset-0 size-full fill-none" stroke-dasharray="2 3">
        <template v-for="item in outerLabels" :key="item.id">
          <path v-if="positions[item.id]" :stroke="item.stroke" :d="positions[item.id]!.path" />
        </template>
      </svg>
      <div
        v-for="item in outerLabels"
        :key="item.id"
        :ref="(el) => setLabelElement(item.id, el)"
        class="pointer-events-none absolute w-max text-2xs leading-3.5 wrap-anywhere"
        :class="item.left ? '-translate-x-full pr-1 text-right' : 'pl-1'"
        :style="positions[item.id]?.style ?? { visibility: 'hidden' }">
        <slot name="label" :label="item">{{ item.label }}</slot>
      </div>
    </template>

    <Transition enter-from-class="opacity-0" leave-to-class="opacity-0">
      <div
        v-if="tooltip"
        :id="tooltipId"
        ref="tooltipPanel"
        role="tooltip"
        class="liquid-glass pointer-events-none absolute z-50 w-max max-w-full min-w-30 rounded-lg bg-fuchsia-100/50 p-2 pb-0.5 text-xs font-medium wrap-anywhere whitespace-pre-line text-slate-950 motion-safe:transition-[opacity,left,top] motion-safe:duration-500 dark:bg-slate-900/70 dark:text-slate-100">
        <div v-if="tooltip.beforeBody">{{ tooltip.beforeBody }}</div>
        <div v-for="row in tooltip.rows" :key="row.key" class="mb-1.5 flex items-start gap-1.5">
          <slot v-if="tooltip.displayColors" name="tooltip-color" :color="row.color" :item="row.item">
            <span
              v-if="row.color"
              aria-hidden="true"
              class="mt-px size-3.5 shrink-0 rounded-full"
              :style="{ background: row.color }" />
          </slot>
          <span v-if="row.before" class="mr-2">{{ row.before }}</span>
          <span class="ml-auto text-right">{{ row.text }}</span>
        </div>
        <div v-if="tooltip.afterBody">{{ tooltip.afterBody }}</div>
        <template v-if="tooltip.title">
          <div class="mt-2 h-px bg-linear-to-r via-slate-200 dark:via-gray-700" />
          <div class="mt-1.5 mb-1 text-center">{{ tooltip.title }}</div>
        </template>
        <div v-if="tooltip.footer">{{ tooltip.footer }}</div>
      </div>
    </Transition>
  </div>
</template>

<script lang="ts">
import type {
  ChartConfiguration,
  ChartConfigurationCustomTypesPerDataset as DatasetConfig,
  Plugin,
  TooltipItem,
  TooltipModel,
} from 'chart.js'
import { clone, merge } from 'chart.js/helpers'
import {
  computed,
  onBeforeUnmount,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
  watchPostEffect,
  type ComponentPublicInstance,
} from 'vue'

import { Chart, getOuterLabelPosition, getOuterLabels, type AdaStatChartType, type OuterLabel } from '@/utils/chartjs'
import { darkMode, trendColors } from '@/utils/settings'

export type ChartConfigurationCustomTypesPerDataset<T extends AdaStatChartType = AdaStatChartType> = DatasetConfig<T>
</script>

<script setup lang="ts" generic="T extends AdaStatChartType">
const { config, label } = defineProps<{
  config?: ChartConfiguration<T> | DatasetConfig<T>
  label: string
}>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const tooltipPanel = useTemplateRef('tooltipPanel')
const tooltipId = useId()
const interactive = computed(
  () => config && config.options?.events?.length !== 0 && config.options?.plugins?.tooltip?.enabled !== false
)
let chart: Chart<T> | undefined

const outerLabels = shallowRef<OuterLabel[]>([])
const positions = shallowRef<Record<number, { style: { top: string; left: string; maxWidth: string }; path: string }>>(
  {}
)
const labelElements = new Map<number, HTMLElement>()
const placeLabels = () => {
  const next: typeof positions.value = {}
  const ring = outerLabels.value[0]
  if (!ring || !canvas.value) {
    positions.value = next
    return
  }
  const { clientWidth, clientHeight } = canvas.value
  const topBound = Math.max(0, ring.centerY - ring.labelRadius)
  const bottomBound = Math.min(clientHeight, ring.centerY + ring.labelRadius)
  for (const left of [true, false]) {
    let remaining = 0
    const column = outerLabels.value.flatMap((item) => {
      const height = labelElements.get(item.id)?.offsetHeight
      if (item.left !== left || !height || remaining + height > bottomBound - topBound) {
        return []
      }
      remaining += height
      return [{ item, height }]
    })
    const gap = column.length > 1 ? Math.min(2, (bottomBound - topBound - remaining) / (column.length - 1)) : 0
    remaining += gap * (column.length - 1)
    let minTop = topBound
    for (const { item, height } of column) {
      const top = Math.max(minTop, Math.min(item.y - height / 2, bottomBound - remaining))
      const { x, maxWidth, path } = getOuterLabelPosition(item, top + height / 2, clientWidth)
      if (maxWidth > 0) {
        next[item.id] = { style: { top: top + 'px', left: x + 'px', maxWidth: maxWidth + 'px' }, path }
      }
      minTop = top + height + gap
      remaining -= height + gap
    }
  }
  positions.value = next
}
const labelObserver = new ResizeObserver(placeLabels)
const setLabelElement = (id: number, el: Element | ComponentPublicInstance | null) => {
  if (el instanceof HTMLElement) {
    labelElements.set(id, el)
    labelObserver.observe(el)
  } else {
    const previous = labelElements.get(id)
    if (previous) {
      labelObserver.unobserve(previous)
    }
    labelElements.delete(id)
  }
}
watch(outerLabels, placeLabels, { flush: 'post' })

const readTooltip = (model: TooltipModel<T>) => ({
  x: model.caretX,
  y: model.caretY,
  title: model.title.join('\n'),
  beforeBody: model.beforeBody.join('\n'),
  afterBody: model.afterBody.join('\n'),
  footer: model.footer.join('\n'),
  displayColors: model.options.displayColors,
  rows: model.body.map((body, i) => {
    const item: TooltipItem<T> = model.dataPoints[i]!
    const marker = item.chart.data.datasets[item.datasetIndex]!.tooltipColor
    const color = (Array.isArray(marker) ? marker[item.dataIndex] : marker) ?? model.labelColors[i]?.backgroundColor
    return {
      key: `${item.datasetIndex}-${item.dataIndex}`,
      color: typeof color === 'string' ? color : undefined,
      item,
      before: body.before.join('\n'),
      text: [...body.lines, ...body.after].join('\n'),
    }
  }),
})
const tooltip = shallowRef<ReturnType<typeof readTooltip>>()
const showTooltip = ({ tooltip: model }: { tooltip: TooltipModel<T> }) => {
  tooltip.value = model.opacity ? readTooltip(model) : undefined
}
watchPostEffect(() => {
  const panel = tooltipPanel.value,
    anchor = tooltip.value,
    el = canvas.value
  if (panel && el && anchor) {
    const x = anchor.x <= el.clientWidth / 2 ? anchor.x + 10 : anchor.x - panel.offsetWidth - 10
    panel.style.left = Math.max(0, Math.min(x, el.clientWidth - panel.offsetWidth)) + 'px'
    panel.style.top =
      Math.max(0, Math.min(anchor.y - panel.offsetHeight / 2, el.clientHeight - panel.offsetHeight)) + 'px'
  }
})

let keyboardSelection: { index: number; label: unknown } | undefined
const clearSelection = (instance: Chart<T>) => {
  keyboardSelection = undefined
  instance.setActiveElements([])
  instance.tooltip?.setActiveElements([], { x: 0, y: 0 })
  tooltip.value = undefined
}
const dismissTooltip = () => {
  if (tooltip.value && chart) {
    clearSelection(chart)
    chart.render()
  }
}
watch(
  () => !!tooltip.value,
  (open, _, onCleanup) => {
    if (open) {
      const controller = new AbortController()
      const options = { capture: true, signal: controller.signal }
      document.addEventListener(
        'pointerdown',
        (event) => {
          if (event.target !== canvas.value) {
            dismissTooltip()
          }
        },
        options
      )
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') {
            dismissTooltip()
          }
        },
        options
      )
      onCleanup(() => controller.abort())
    }
  }
)

const selectPoint = (instance: Chart<T>, index: number) => {
  const metas = instance.getSortedVisibleDatasetMetas()
  const active = metas.filter((meta) => meta.data[index]).map((meta) => ({ datasetIndex: meta.index, index }))
  if (active.length) {
    const point = instance.getDatasetMeta(active[0]!.datasetIndex).data[index]!.tooltipPosition(true)
    instance.setActiveElements(active)
    instance.tooltip?.setActiveElements(active, point)
    keyboardSelection = { index, label: instance.data.labels?.[index] }
  }
}
const stepPoint = (step: number) => {
  if (chart && interactive.value) {
    const current = tooltip.value?.rows[0]?.item.dataIndex ?? -1
    selectPoint(chart, Math.max(0, current + step))
    chart.render()
  }
}
const onFocus = () => {
  if (canvas.value?.matches(':focus-visible')) {
    stepPoint(1)
  }
}

const overlays: Plugin<T> = {
  id: 'adaStatOverlays',
  beforeEvent(_, { event, replay }) {
    if (event.type === 'mouseout' && event.native instanceof PointerEvent && event.native.pointerType === 'touch') {
      return false
    }
    if (!replay) {
      keyboardSelection = undefined
    }
  },
  afterUpdate(instance) {
    const options = config?.options?.plugins?.outerLabels
    outerLabels.value = options?.enabled ? getOuterLabels(instance, options) : []
    // Chart.js replays the pointer after a resize or data update. Keep a keyboard-selected value on its axis label.
    if (keyboardSelection) {
      const { label, index } = keyboardSelection
      const next = instance.data.labels?.indexOf(label) ?? index
      clearSelection(instance)
      if (next >= 0) {
        selectPoint(instance, next)
      }
    }
  },
}

watch(
  [canvas, () => config, darkMode, trendColors],
  ([el, config]) => {
    if (!el || !config) {
      chart?.destroy()
      chart = undefined
      keyboardSelection = undefined
      tooltip.value = undefined
      outerLabels.value = []
      return
    }

    const type = 'type' in config ? config.type : undefined
    const ring = (type ?? config.data.datasets[0]?.type) === 'doughnut'
    const next = { ...config, plugins: [...(config.plugins ?? []), overlays] }
    next.data = clone(config.data)
    next.options = merge(
      {
        animation: false as const,
        maintainAspectRatio: false,
        font: { family: getComputedStyle(el).fontFamily },
        // Use pointerleave to distinguish mouse exits from the compatibility mouseout after a tap.
        events: Chart.defaults.events.map((event) => (event === 'mouseout' ? 'pointerleave' : event)),
        interaction: { mode: ring ? ('nearest' as const) : ('index' as const), intersect: ring },
        plugins: { tooltip: {} },
      },
      config.options
    )
    const tooltipOptions = next.options?.plugins?.tooltip
    if (tooltipOptions && interactive.value) {
      Object.assign(tooltipOptions, { enabled: false, animation: false, external: showTooltip })
    } else {
      dismissTooltip()
    }

    if (chart && ('type' in chart.config ? chart.config.type : undefined) === type) {
      chart.data = next.data
      chart.options = next.options!
      chart.config.plugins!.splice(0, chart.config.plugins!.length, ...next.plugins)
      chart.update('none')
    } else {
      chart?.destroy()
      keyboardSelection = undefined
      tooltip.value = undefined
      chart = new Chart<T>(el, next)
    }
  },
  { deep: true, flush: 'post' }
)

onBeforeUnmount(() => {
  labelObserver.disconnect()
  chart?.destroy()
})
</script>
