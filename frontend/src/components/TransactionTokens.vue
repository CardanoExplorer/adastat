<template>
  <div
    v-if="tokens.length"
    class="flex max-w-md flex-wrap items-baseline gap-1 text-3xs leading-4"
    :class="{ 'in-[td]:w-60 in-[td]:max-w-[60vw]': tokens.length > 3 }">
    <PageLink
      v-for="token of expanded || tokens.length <= 3 ? tokens : tokens.slice(0, 2)"
      :key="token.fingerprint"
      :to="{ name: 'token', params: { id: token.fingerprint } }"
      :title="`${formatAssetAmountParts(BigInt(token.quantity), token.decimals, '', signed).text} ${tokenName(token)}`"
      class="w-max max-w-28 truncate rounded-xs px-1"
      :class="signed ? (BigInt(token.quantity) < 0n ? 'bg-down-400/40' : 'bg-up-400/40') : 'bg-teal-400/40'">
      <FormattedAmount :value="BigInt(token.quantity)" :fraction-digits="token.decimals" symbol="" :sign="signed" />
      {{ tokenName(token) }}
    </PageLink>
    <button
      v-if="tokens.length > 3"
      type="button"
      :aria-expanded="expanded"
      class="underline decoration-dashed underline-offset-2"
      @click="emit('toggle')">
      {{ expanded ? t('show.less') : t('more.n', { n: tokens.length - 2 }) }}
    </button>
  </div>
  <template v-else>–</template>
</template>
<script setup lang="ts">
import { t } from '@/i18n'
import { formatAssetAmountParts } from '@/utils/formatter'
import type { TokenInfo } from '@/utils/tokens'
import FormattedAmount from '@/components/FormattedAmount.vue'

defineProps<{
  tokens: (TokenInfo & { decimals: number; quantity: bigint | number | string })[]
  expanded: boolean
  signed?: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
const tokenName = (token: TokenInfo) => token.name || token.asset_name || token.fingerprint
</script>
