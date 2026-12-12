<template>
  <div class="relative min-w-0">
    <svg
      ref="diagram"
      role="img"
      :aria-label="description"
      class="absolute inset-0 size-full select-none"
      text-anchor="middle">
      <defs v-if="figures.some((figure) => figure.mixed)">
        <linearGradient :id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0" stop-color="currentColor" :class="up" />
          <stop offset="1" stop-color="currentColor" :class="down" />
        </linearGradient>
      </defs>
      <line v-for="index of links" :key="index" class="stroke-slate-400 dark:stroke-slate-500" />
      <g
        v-for="(figure, index) of figures"
        :key="index"
        class="block motion-safe:cursor-grab motion-safe:touch-none motion-safe:active:cursor-grabbing"
        :class="figure.color">
        <path
          class="fill-sky-50 stroke-2 dark:fill-gray-900"
          :stroke="figure.mixed ? `url(#${gradient})` : 'currentColor'"
          :stroke-dasharray="figure.dashes" />
        <g
          class="pointer-events-none"
          :class="{
            '-rotate-90': figure.kind === 'rewards' || figure.kind === 'mint',
            '-translate-x-1': figure.kind === 'rewards',
          }">
          <text
            v-for="(line, i) of figure.lines"
            :key="i"
            :y="(i - (figure.lines.length - 1) / 2) * (figure.lines.length === 3 ? 14 : 17)"
            dy="0.35em"
            class="fill-current"
            :class="[line.color, line.small ? 'text-[0.625rem]' : 'text-s']">
            <tspan>{{ line.recipients ? '🐚 ' : '' }}{{ line.text }}</tspan>
            <tspan v-if="line.second" dx="4" :class="line.second.color" class="fill-current">
              {{ line.second.text }}
            </tspan>
          </text>
        </g>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, useId, useTemplateRef, watch } from 'vue'

import { t } from '@/i18n'
import { formatBytes, formatNumber, formatShortAmount } from '@/utils/formatter'
import { mountTxDiagram, type TxFigure } from '@/utils/matter-tx'
import { getTransactionSummary, type TransactionItemData } from '@/utils/transaction-item'

type Line = {
  text: string
  color?: string
  small?: boolean
  recipients?: boolean
  second?: { text: string; color: string }
}
type Figure = TxFigure & {
  color: string
  lines: Line[]
  dashes?: string
  mixed?: boolean
  linked?: boolean
}

const { data } = defineProps<{ data: TransactionItemData }>()
const diagram = useTemplateRef('diagram')
const gradient = useId()
const up = 'text-up-600 dark:text-up-400'
const down = 'text-down-600 dark:text-down-400'
const neutral = 'text-slate-950 dark:text-gray-100'

const figures = computed(() => {
  const { summary, metadataSize, datums, withdrawalSum, minted, burned, deposits, refunds } =
    getTransactionSummary(data)
  const items: Figure[] = []
  if (BigInt(data.fee) > 0n) {
    items.push({
      kind: 'fee',
      color: 'text-orange-600 dark:text-orange-400',
      lines: [{ text: formatShortAmount(data.fee) }, { text: t('fee'), small: true }],
    })
  }
  if (data.certificate) {
    items.push({
      kind: 'certificates',
      color: 'text-lime-700 dark:text-lime-400',
      lines: [
        { text: formatNumber(data.certificate), color: neutral },
        { text: t('certificates'), small: true },
      ],
    })
  }
  if (data.metadata.rows.length) {
    items.push({
      kind: 'metadata',
      color: 'text-slate-600 dark:text-gray-400',
      dashes: '2 2',
      lines: [{ text: formatBytes(metadataSize) }, { text: t('metadata'), small: true }],
    })
  }
  if (datums) {
    items.push({
      kind: 'datum',
      color: 'text-violet-600 dark:text-violet-400',
      dashes: '2 2',
      lines: [{ text: t('datum'), small: true }, { text: formatNumber(datums) }],
    })
  }
  if (data.withdrawals.rows.length) {
    items.push({
      kind: 'rewards',
      color: down,
      lines: [{ text: formatShortAmount(-withdrawalSum) }, { text: t('rewards'), small: true }],
    })
  }
  if (minted || burned) {
    const lines: Line[] = []
    if (minted) {
      lines.push({ text: t('summary.mint'), color: up, small: true })
    }
    const burn = { text: formatNumber(-burned), color: down }
    lines.push(minted ? { text: '+' + formatNumber(minted), color: up, second: burned ? burn : undefined } : burn)
    if (burned) {
      lines.push({ text: t('summary.burn'), color: down, small: true })
    }
    items.push({ kind: 'mint', color: minted ? up : down, lines, mixed: !!minted && !!burned })
  }
  if (deposits || refunds) {
    const lines: Line[] = []
    if (deposits) {
      lines.push({ text: t('deposit'), color: down, small: true })
    }
    const refund = { text: '+' + formatShortAmount(refunds), color: up }
    lines.push(
      deposits ? { text: formatShortAmount(-deposits), color: down, second: refunds ? refund : undefined } : refund
    )
    if (refunds) {
      lines.push({ text: t('refund'), color: up, small: true })
    }
    items.push({ kind: 'deposit', color: deposits ? down : up, lines, mixed: !!deposits && !!refunds })
  }

  const recipients = summary
    .map(({ amount, tokens }) => ({ amount, tokens: tokens.filter((token) => token.quantity > 0n) }))
    .filter(({ amount, tokens }) => amount > 0n || tokens.length)
  const addRecipient = (amount: bigint, tokens: number, adaCount?: number, tokenCount?: number) => {
    if (amount > 0n) {
      const lines: Line[] = [{ text: formatShortAmount(amount), color: neutral }]
      if (adaCount) {
        lines.unshift({ text: formatNumber(adaCount), small: true, recipients: true })
      }
      items.push({
        kind: adaCount ? 'groupedAda' : 'ada',
        color: 'text-blue-600 dark:text-sky-400',
        lines,
        dashes: adaCount ? '4 2' : undefined,
      })
    }
    if (tokens) {
      const lines: Line[] = [
        { text: formatNumber(tokens), color: neutral },
        { text: t(tokens === 1 ? 'token' : 'tokens'), small: true },
      ]
      if (tokenCount) {
        lines.unshift({ text: formatNumber(tokenCount), small: true, recipients: true })
      }
      items.push({
        kind: tokenCount ? 'groupedTokens' : 'tokens',
        color: 'text-amber-700 dark:text-yellow-400',
        lines,
        dashes: tokenCount ? '4 2' : undefined,
        linked: amount > 0n,
      })
    }
  }
  if (recipients.length > 5) {
    const ada = recipients.filter(({ amount }) => amount > 0n)
    const tokens = recipients.filter((row) => row.tokens.length)
    const fingerprints = new Set(tokens.flatMap((row) => row.tokens.map((token) => token.fingerprint)))
    addRecipient(
      ada.reduce((sum, row) => sum + row.amount, 0n),
      fingerprints.size,
      ada.length,
      tokens.length
    )
  } else {
    for (const { amount, tokens } of recipients) {
      addRecipient(amount, tokens.length)
    }
  }
  return items
})

const links = computed(() => figures.value.flatMap((figure, index) => (figure.linked ? [index] : [])))
const description = computed(() =>
  figures.value
    .map(({ lines }) =>
      lines
        .map(({ text, recipients, second }) =>
          recipients ? t('recipients') + ' ' + text : second ? text + ' ' + second.text : text
        )
        .join(' ')
    )
    .join(', ')
)

watch(
  [diagram, description],
  ([svg], _, onCleanup) => {
    if (svg) {
      onCleanup(mountTxDiagram(svg, figures.value, links.value))
    }
  },
  { flush: 'post' }
)
</script>
