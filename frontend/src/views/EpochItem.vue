<template>
  <h1 class="text-2xl font-medium">
    {{ t('epoch') }}
    <span class="text-sky-500 dark:text-sky-400">{{ formatNumber(epoch) }}</span>
  </h1>
</template>

<script setup lang="ts">
import { t } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { formatNumber } from '@/utils/formatter'

const { route } = useNavigation()
const epoch = BigInt(route.value.params.id as string)
</script>
