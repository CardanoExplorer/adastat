<template>
  <div v-if="tokens.length" class="text-3xs flex max-w-md flex-wrap items-baseline gap-1 leading-4">
    <PageLink
      v-for="token of expanded || tokens.length <= 3 ? tokens : tokens.slice(0, 2)"
      :key="token.fingerprint"
      :to="{ name: 'token', params: { id: token.fingerprint } }"
      class="max-w-full rounded-xs px-1 wrap-anywhere whitespace-normal"
      :class="signed ? (BigInt(token.quantity) < 0n ? 'bg-down-400/40' : 'bg-up-400/40') : 'bg-teal-400/40'">
      <FormattedAmount :value="BigInt(token.quantity)" :fraction-digits="token.decimals" symbol="" :sign="signed" />
      {{ token.name || token.asset_name || token.fingerprint }}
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
import type { TokenInfo } from '@/utils/tokens'
import FormattedAmount from '@/components/FormattedAmount.vue'

defineProps<{
  tokens: (TokenInfo & { decimals: number; quantity: bigint | number | string })[]
  expanded: boolean
  signed?: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>
