<template>
  <figure>
    <ChartJS
      class="grid h-40 place-items-center"
      :config="config"
      :label="`${t('proto.versions')}, ${t('n.hour', period)}`">
      <div
        role="group"
        :aria-label="t('proto.versions')"
        class="grid size-15 place-content-center divide-y divide-slate-200 rounded-full bg-sky-50 text-2xs font-medium dark:divide-gray-600 dark:bg-gray-800">
        <button
          v-for="hours in periods"
          :key="hours"
          type="button"
          :aria-label="t('n.hour', hours)"
          :aria-pressed="period === hours"
          class="min-h-6 min-w-10 px-1 opacity-65 hover:opacity-100 focus-visible:-outline-offset-2 aria-pressed:font-semibold aria-pressed:opacity-100"
          @click="period = hours">
          {{ t('n.hour.short', hours) }}
        </button>
      </div>
      <p
        v-if="!config"
        role="status"
        class="absolute inset-x-0 bottom-2 text-center text-xs text-slate-500 dark:text-gray-400">
        {{ t('n.block', 0) }}
      </p>
    </ChartJS>
    <figcaption class="text-center text-xs leading-4 text-slate-500 capitalize sm:mt-1 dark:text-gray-400">
      {{ t('proto.versions') }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import type { ArcElement, ChartConfiguration, Plugin } from 'chart.js'
import { computed, ref } from 'vue'

import { t } from '@/i18n'
import type { BlockData } from '@/utils/blocks'
import { formatNumber, formatUnit } from '@/utils/formatter'

import ChartJS from '@/components/ChartJS.vue'

const { versions } = defineProps<{ versions: BlockData['versions'] }>()
const periods = [1, 24] as const
const period = ref<(typeof periods)[number]>(24)
const maxSectors = 12
const style = getComputedStyle(document.documentElement)
const colors = [
  '--color-sky-400',
  '--color-emerald-400',
  '--color-amber-400',
  '--color-violet-400',
  '--color-rose-400',
  '--color-cyan-400',
  '--color-lime-400',
  '--color-orange-400',
  '--color-fuchsia-400',
  '--color-teal-400',
  '--color-red-400',
  '--color-indigo-400',
].map((token) => style.getPropertyValue(token).trim())

const reserveGaps: Plugin<'doughnut'> = {
  id: 'protocolVersionGaps',
  afterDatasetUpdate(_, { meta }) {
    const arcs = meta.data as ArcElement[]
    const first = arcs[0]!
    if (arcs.length < 2 || !first.outerRadius) {
      return
    }
    // Chart.js trims the native gap from each sector. Reserve that space first
    // so even one block gets its share of the painted ring.
    const { spacing } = first.options
    const gap = 2 * Math.asin(spacing / (first.innerRadius + first.outerRadius + spacing))
    const circumference = arcs.at(-1)!.endAngle - first.startAngle
    const available = circumference - gap * arcs.length
    if (available > 0) {
      let start = first.startAngle
      for (const arc of arcs) {
        arc.startAngle = start
        arc.circumference = gap + (arc.circumference / circumference) * available
        start += arc.circumference
        arc.endAngle = start
      }
    }
  },
}

const config = computed<ChartConfiguration<'doughnut'> | undefined>(() => {
  const entries = Object.entries(versions)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([version, counts], index) => ({ version, count: counts[period.value], index }))
  const active = entries.filter(({ count }) => count > 0)
  if (!active.length) {
    return
  }

  const total = active.reduce((sum, { count }) => sum + count, 0)
  // Keep the version order on the ring even when block counts decide which versions fit.
  const visible =
    active.length <= maxSectors
      ? active
      : active
          .sort((a, b) => b.count - a.count)
          .slice(0, maxSectors - 1)
          .sort((a, b) => a.index - b.index)
  const labels = visible.map(({ version }) => version)
  const data = visible.map(({ count }) => count)
  // Keep a version's color across periods whenever the full list fits the palette.
  const backgroundColor = visible.map(({ index }, i) => colors[entries.length <= colors.length ? index : i]!)
  const otherCount = total - data.reduce((sum, count) => sum + count, 0)
  if (otherCount > 0) {
    labels.push(t('other'))
    data.push(otherCount)
    backgroundColor.push(style.getPropertyValue('--color-slate-400').trim())
  }
  return {
    type: 'doughnut',
    plugins: [reserveGaps],
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor,
          hoverBackgroundColor: backgroundColor,
          borderWidth: 0,
          spacing: data.length > 1 ? 2 : 0,
          spacingMode: 'parallel',
          borderRadius: data.length > 1 ? 2 : 0,
        },
      ],
    },
    options: {
      layout: { padding: 5 },
      plugins: {
        outerLabels: { enabled: true },
        tooltip: {
          callbacks: {
            title: (items) => {
              const { dataIndex, label } = items[0]!
              return dataIndex < visible.length ? `v${label}` : label
            },
            label: ({ parsed }) => formatUnit(formatNumber((parsed * 100) / total, 2), '%'),
          },
        },
      },
    },
  }
})
</script>
