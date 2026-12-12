<template>
  <component
    :is="activityTypes[type].icon"
    aria-hidden="true"
    class="mt-1 size-9 shrink-0 stroke-[0.5] opacity-80"
    :class="activityTypes[type].class" />
</template>

<script setup lang="ts">
import WalletInIcon from '@/assets/icons/wallet_in.svg?component'
import WalletIntraIcon from '@/assets/icons/wallet_intra.svg?component'
import WalletOutIcon from '@/assets/icons/wallet_out.svg?component'
import WalletRewardIcon from '@/assets/icons/wallet_reward.svg?component'
import WalletSwapIcon from '@/assets/icons/wallet_swap.svg?component'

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

defineProps<{ type: keyof typeof activityTypes }>()
</script>
