<template>
  <section v-for="group in groups" :key="group.key">
    <h2
      data-feed-heading
      class="sticky top-8 z-20 bg-sky-50/95 p-2 pt-4 text-sm font-light sm:top-13 sm:px-4 md:top-18 dark:bg-gray-900/95">
      {{ group.date }}
    </h2>
    <article
      v-for="entry in group.entries"
      :key="entry.key"
      :data-first-record="entry.first ? '' : undefined"
      :data-activity-key="entry.key"
      class="pb-3 text-sm">
      <div
        class="rounded-lg bg-white/60 p-2 hover:bg-fuchsia-100/30 sm:p-4 dark:bg-gray-800/30 dark:hover:bg-gray-700/20">
        <div class="flex gap-2 sm:gap-4">
          <component
            :is="activityTypes[entry.type].icon"
            aria-hidden="true"
            class="mt-1 size-9 shrink-0 stroke-[0.5] opacity-80"
            :class="activityTypes[entry.type].class" />
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1">
              <span>{{ t(`summary.${entry.type}`) }}</span>
              <span
                v-for="cert in entry.row.certs"
                :key="cert"
                class="rounded-xs bg-sky-500/50 px-1 text-2xs whitespace-nowrap">
                {{ t(`summary.${cert}`) }}
              </span>
            </div>
            <div
              class="mt-1 font-alt wrap-anywhere opacity-90"
              :class="
                BigInt(entry.row.amount) < 0n ? 'text-down-600 dark:text-down-400' : 'text-up-600 dark:text-up-400'
              ">
              {{ (BigInt(entry.row.amount) > 0n ? '+' : '') + formatAda(entry.row.amount) }}
            </div>
          </div>
          <div class="ml-auto shrink-0 text-right text-2xs leading-4">
            <template v-if="entry.row.tx_hash">
              <div class="text-3xs mb-2 inline-block rounded-xs bg-up-500/50 px-2 py-1 dark:bg-up-700">
                {{ t('high') }}
              </div>
              <time
                :datetime="new Date(entry.row.time * 1000).toISOString()"
                :title="entry.row.tx_hash"
                class="block opacity-80"
                >{{ formatTime(entry.row.time) }}</time
              >
            </template>
            <template v-else>
              <PageLink
                :to="{ name: 'epoch', params: { id: entry.row.epoch_no } }"
                class="mb-2 block text-sky-500 underline dark:text-cyan-400">
                {{ t('epoch') }} {{ formatNumber(entry.row.epoch_no) }}
              </PageLink>
              <time
                :datetime="new Date(entry.row.time * 1000).toISOString()"
                class="text-amber-700 opacity-80 dark:text-orange-300"
                >{{ formatTime(entry.row.time) }}</time
              >
            </template>
          </div>
        </div>
        <div v-if="entry.row.tokens.rows.length" class="text-3xs mt-1 ml-11 flex flex-wrap gap-1 leading-4 sm:ml-13">
          <span
            v-for="token in tokensExpanded(entry.key) || entry.row.tokens.rows.length <= 3
              ? entry.row.tokens.rows
              : entry.row.tokens.rows.slice(0, 2)"
            :key="token.policy + token.asset_name_hex"
            :title="`${formatQuantity(token)} ${tokenName(token)}`"
            class="max-w-28 truncate rounded-xs px-1"
            :class="BigInt(token.quantity) < 0n ? 'bg-down-400/50' : 'bg-up-400/50'">
            {{ formatQuantity(token) }} {{ tokenName(token) }}
          </span>
          <button
            v-if="entry.row.tx_hash && entry.row.tokens.rows.length > 3"
            type="button"
            :aria-expanded="tokensExpanded(entry.key)"
            class="underline decoration-dashed underline-offset-2 opacity-90"
            @click="emit('toggleTokens', entry.row.tx_hash)">
            {{ tokensExpanded(entry.key) ? t('show.less') : t('more.n', { n: entry.row.tokens.rows.length - 2 }) }}
          </button>
        </div>
        <p v-if="entry.row.desc" class="mt-1 ml-11 text-2xs wrap-anywhere whitespace-pre-line opacity-80 sm:ml-13">
          {{ entry.row.desc }}
        </p>
      </div>
    </article>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import WalletInIcon from '@/assets/icons/wallet_in.svg?component'
import WalletIntraIcon from '@/assets/icons/wallet_intra.svg?component'
import WalletOutIcon from '@/assets/icons/wallet_out.svg?component'
import WalletRewardIcon from '@/assets/icons/wallet_reward.svg?component'
import WalletSwapIcon from '@/assets/icons/wallet_swap.svg?component'

import { t } from '@/i18n'
import { type AccountActivityRow, type AccountActivityToken, getAccountActivityType } from '@/utils/accounts'
import { formatAda, formatDate, formatDecimal, formatNumber, formatTime } from '@/utils/formatter'

const { rows, expandedTransactions } = defineProps<{
  rows: AccountActivityRow[]
  expandedTransactions?: ReadonlySet<string>
}>()
const emit = defineEmits<{ toggleTokens: [txHash: string] }>()
const tokensExpanded = (hash: string) => expandedTransactions?.has(hash) ?? false
const activityTypes = {
  in: { icon: WalletInIcon, class: 'text-up-600 dark:text-up-400' },
  out: { icon: WalletOutIcon, class: 'text-down-600 dark:text-down-400' },
  intra: {
    icon: WalletIntraIcon,
    class: 'text-up-600 *:last:text-down-600 dark:text-up-500 dark:*:last:text-down-500',
  },
  swap: { icon: WalletSwapIcon, class: 'text-up-600 *:last:text-down-600 dark:text-up-500 dark:*:last:text-down-500' },
  reward: { icon: WalletRewardIcon, class: 'text-yellow-600' },
}
const tokenName = (token: AccountActivityToken) => token.name || token.asset_name || token.fingerprint
const formatQuantity = (token: AccountActivityToken) =>
  (BigInt(token.quantity) > 0n ? '+' : '') + formatDecimal(BigInt(token.quantity), token.decimals ?? 0)

const groups = computed(() => {
  type Entry = {
    row: AccountActivityRow
    key: string
    first: boolean
    type: ReturnType<typeof getAccountActivityType>
  }
  const result: { key: string; date: string; entries: Entry[] }[] = []
  for (const [index, row] of rows.entries()) {
    const key = row.tx_hash ?? `reward-${row.epoch_no}`
    const date = formatDate(row.time)
    let group = result.at(-1)
    if (group?.date !== date) {
      group = { key, date, entries: [] }
      result.push(group)
    }
    group.entries.push({
      row,
      key,
      first: index === 0,
      type: getAccountActivityType(row),
    })
  }
  return result
})
</script>
