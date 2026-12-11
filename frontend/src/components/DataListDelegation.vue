<template>
  <div class="flex w-max items-center gap-1">
    <DataListPool v-if="delegation.type === 'pool'" v-bind="delegation.to" />
    <DataListDRep v-else v-bind="delegation.to" />

    <div class="grid">
      <div class="col-start-1 row-start-1 px-8 text-center text-s leading-5 whitespace-nowrap">
        {{ t(`${delegation.type}.delegation`) }}
      </div>
      <div class="col-start-1 row-start-1 flex items-end px-1">
        <svg
          aria-hidden="true"
          viewBox="0 0 60 44"
          preserveAspectRatio="none"
          fill="none"
          stroke="currentColor"
          class="h-11 w-15 flex-auto">
          <path
            d="M6 21c9 1 18-2 24 6 11 15-11 9 0 0 7-5 24-3 30 4"
            stroke-dasharray="0 2 0 0 3 0"
            vector-effect="non-scaling-stroke"
            class="opacity-50" />
          <path
            d="M0 20l6-1-1 4Z"
            fill="currentColor"
            vector-effect="non-scaling-stroke"
            class="text-sky-500 dark:text-cyan-400" />
        </svg>
        <div v-if="delegation.type === 'pool'" class="mx-1 font-alt whitespace-nowrap text-lime-700 dark:text-lime-400">
          <TooltipAmount :value="delegation.amount" />
        </div>
        <svg aria-hidden="true" viewBox="0 0 60 44" fill="none" stroke="currentColor" class="h-11 w-15 shrink-0">
          <path
            v-if="previousPool"
            d="M60 17C39 15 35 37 43 38c3 1 9-11-14-9-15 2-7 6-29 6"
            stroke-dasharray="3 2"
            vector-effect="non-scaling-stroke"
            class="opacity-50" />
          <template v-else>
            <path
              d="M54 25c17 30-22 13-16 3 4-6 14 16-9 12-15-2-7-6-29-8M49 20a4 1.6 0 106 0"
              stroke-dasharray="3 2"
              vector-effect="non-scaling-stroke"
              class="opacity-50" />
            <path
              d="M52 18C75-5 29-5 52 18M52 5a2 2 0 10.1 0"
              vector-effect="non-scaling-stroke"
              class="text-lime-600 dark:text-lime-400" />
          </template>
        </svg>
      </div>
    </div>

    <div
      v-if="previousPool"
      role="group"
      :aria-label="t('table_cols.pool.delegators.prev_pool')"
      class="origin-left scale-90 opacity-70 focus-within:opacity-100 hover:opacity-100">
      <DataListPool v-bind="previousPool" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'

import DataListDRep from '@/components/DataListDRep.vue'
import DataListPool from '@/components/DataListPool.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'

type Pool = { hash: string; bech32: string; name: string | null; ticker: string | null }

const { delegation } = defineProps<{
  delegation:
    | { type: 'pool'; to: Pool; from?: Pool | null; amount: string | null }
    | { type: 'drep'; to: { bech32: string; name?: string | null } }
}>()
const previousPool = computed(() => (delegation.type === 'pool' ? delegation.from : undefined))
</script>
