<template>
  <figure>
    <ChartJS
      class="grid h-40 place-items-center"
      :config="config"
      :label="`${t('blocks.chain_density_24h')}, ${averagePercent}`">
      <div
        v-if="config && averageLineStyle"
        aria-hidden="true"
        class="pointer-events-none absolute flex -translate-y-1/2 items-center text-amber-500 dark:text-amber-300"
        :style="averageLineStyle">
        <span class="flex-1 border-t border-dashed" />
        <span
          class="rounded-sm bg-amber-500 px-1 text-2xs font-semibold text-white dark:bg-amber-300 dark:text-gray-900">
          {{ averagePercent }}
        </span>
        <span class="flex-1 border-t border-dashed" />
      </div>
      <p v-if="!config" role="status" class="text-xs text-slate-500 dark:text-gray-400">{{ t('n.block', 0) }}</p>
    </ChartJS>
    <figcaption class="text-center text-xs leading-4 text-slate-500 sm:mt-1 dark:text-gray-400">
      {{ t('blocks.chain_density_24h') }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import type { ChartConfiguration } from 'chart.js'
import { computed, shallowRef, type CSSProperties } from 'vue'

import { t } from '@/i18n'
import type { BlockData } from '@/utils/blocks'
import { formatDateTime, formatNumber, formatUnit } from '@/utils/formatter'
import { darkMode } from '@/utils/settings'

import ChartJS from '@/components/ChartJS.vue'

const { density } = defineProps<{ density: BlockData['density'] }>()
const formatDensity = (ratio: number, digits = 2) => formatUnit(formatNumber(ratio * 100, digits), '%')
const average = computed(() => (density.length ? density.reduce((sum, ratio) => sum + ratio, 0) / density.length : 0))
const averagePercent = computed(() => formatDensity(average.value, 0))
const averageLineStyle = shallowRef<CSSProperties>()
const hours = computed(() => {
  const firstHour = Math.floor(Date.now() / 3_600_000) - density.length + 1
  return density.map((_, i) => (firstHour + i) * 3600)
})
const style = getComputedStyle(document.documentElement)
const config = computed<ChartConfiguration<'bar'> | undefined>(() => {
  if (!density.length) {
    return
  }
  const color = style.getPropertyValue(darkMode.value ? '--color-sky-400' : '--color-blue-500').trim()
  const hoverColor = darkMode.value ? style.getPropertyValue('--color-sky-500').trim() : color
  const percentages = density.map((ratio) => formatDensity(ratio))
  return {
    type: 'bar',
    plugins: [
      {
        id: 'chainDensityAverage',
        afterLayout({ chartArea, scales }) {
          averageLineStyle.value = {
            left: chartArea.left + 'px',
            width: chartArea.width + 'px',
            top: scales.y!.getPixelForValue(average.value) + 'px',
          }
        },
      },
    ],
    data: {
      labels: hours.value,
      datasets: [
        {
          data: density,
          backgroundColor: density.map(
            (_, i) => `color-mix(in oklab, ${color} ${i === density.length - 1 ? 40 : 70}%, transparent)`
          ),
          hoverBackgroundColor: `color-mix(in oklab, ${hoverColor} 90%, transparent)`,
          borderWidth: 1,
          hoverBorderWidth: 0,
          borderRadius: 4,
        },
      ],
    },
    options: {
      plugins: {
        tooltip: {
          callbacks: {
            title: (items) => formatDateTime(Number(items[0]!.label)),
            label: ({ dataIndex }) => percentages[dataIndex]!,
          },
        },
      },
      scales: {
        x: { border: { display: false }, grid: { drawOnChartArea: false }, ticks: { display: false } },
        y: {
          position: 'right',
          border: { display: false },
          ticks: { callback: (v) => (v ? formatDensity(Number(v)) : '') },
        },
      },
    },
  }
})
</script>
