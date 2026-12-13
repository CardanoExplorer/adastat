<template>
  <div
    class="flex w-max items-start gap-1.5 max-sm:max-w-[max(11rem,100vw-var(--table-pinned-width)-2rem)] max-sm:in-[td:first-child]:max-w-44 sm:gap-2.5"
    :class="{ 'max-sm:grid max-sm:w-84 max-sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]': from }">
    <DataListPool v-bind="to" :compact="!!from" class="min-w-0" />
    <template v-if="from">
      <ArrowIcon aria-hidden="true" class="mt-2 size-6 stroke-[1.5] text-slate-500 sm:hidden dark:text-gray-400" />
      <svg
        aria-hidden="true"
        viewBox="0 0 64 28"
        fill="none"
        stroke="currentColor"
        class="mt-1 hidden h-8 w-17 shrink-0 text-slate-500 sm:block dark:text-gray-400">
        <path d="M63 11C48 11 45 21 32 21C19 21 22 4 28 7C34 9 30 18 23 15C16 12 10 11 5 11" stroke-dasharray="2 2" />
        <path d="M1 11L9 8V14Z" fill="currentColor" stroke="none" />
      </svg>
      <div
        role="group"
        :aria-label="t('table_cols.pool.delegators.prev_pool')"
        class="opacity-50 focus-within:opacity-100 hover:opacity-100">
        <DataListPool v-bind="from" compact class="origin-top-left scale-90" />
      </div>
    </template>
    <svg
      v-else
      aria-hidden="true"
      viewBox="0 0 60 44"
      fill="none"
      stroke="currentColor"
      class="h-11 w-15 shrink-0 origin-left scale-90 opacity-70">
      <path
        d="M54 25C68 44 31 44 36 29C40 18 52 40 27 33C16 30 17 20 1 20M49 20a4 1.6 0 1 0 6 0"
        stroke-dasharray="3 2"
        class="text-slate-500 dark:text-gray-400" />
      <path d="M52 18C75-5 29-5 52 18M52 5a2 2 0 1 0 .1 0" class="text-lime-700 dark:text-lime-400" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import ArrowIcon from '@/assets/icons/arrow.svg?component'

import { t } from '@/i18n'

import DataListPool from '@/components/DataListPool.vue'

type Pool = { hash: string; bech32: string; name: string | null; ticker: string | null }

defineProps<{ to: Pool; from: Pool | null }>()
</script>
