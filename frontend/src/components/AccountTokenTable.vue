<template>
  <DataList
    view="account.fts"
    :cols="cols"
    caption="tokens"
    :rows="rows"
    :loading="loading"
    :unique-key="(row) => row.fingerprint">
    <template #token="{ row }">
      <div class="flex w-max max-w-52 gap-2.5 font-sans md:max-w-60">
        <VImg
          :src="row.image"
          :alt="tokenName(row)"
          class="mt-0.5 size-10 shrink-0 rounded"
          :class="{ 'opacity-50': row.genuine === false }" />
        <div class="min-w-0">
          <div class="mb-1 flex h-lh items-center gap-1">
            <span class="truncate font-medium" :title="tokenName(row)">{{ tokenName(row) }}</span>
            <CopyToClipboard :text="row.fingerprint" class="size-6 p-1 text-blue-500 dark:text-sky-400" />
          </div>
          <div v-if="row.ticker" class="truncate" :title="row.ticker">
            <span class="text-xs">{{ row.ticker }}</span>
          </div>
          <div v-if="row.genuine === false" class="mt-1 text-red-600 dark:text-red-400" :title="t('scam.desc')">
            <span class="text-xs">{{ t('scam.likely') }}</span>
          </div>
        </div>
      </div>
    </template>
    <template #balance="{ row }">{{ formatAssetAmountParts(row.quantity, row.decimals, '').text }}</template>
    <template v-for="field of identifierFields" :key="field" #[field]="{ row }">
      <div class="flex h-lh items-center gap-1">
        <span class="w-40 max-w-[30vw] truncate" :title="row[field]">{{ row[field] }}</span>
        <CopyToClipboard :text="row[field]" class="size-6 p-1 text-blue-500 dark:text-sky-400" />
      </div>
    </template>
  </DataList>
</template>

<script setup lang="ts">
import { t } from '@/i18n'
import type { AccountTokenRow } from '@/utils/accounts'
import { formatAssetAmountParts } from '@/utils/formatter'

import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataList from '@/components/DataList.vue'
import VImg from '@/components/VImg.vue'

defineProps<{ rows: AccountTokenRow[]; loading?: boolean }>()
const identifierFields = ['policy', 'fingerprint'] as const
const cols = (['token', 'balance', ...identifierFields] as const).map((id) => ({
  id,
  name: `table_cols.account.fts.${id}` as const,
}))
const tokenName = (row: AccountTokenRow) =>
  row.name?.trim() || row.asset_name?.trim() || row.asset_name_hex || row.fingerprint
</script>
