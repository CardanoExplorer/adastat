<script setup lang="ts">
import type { Component } from 'vue'
import { RouterLink } from 'vue-router'

import HomeIcon from '@/assets/icons/home.svg?component'
import MenuGovActionsIcon from '@/assets/icons/menu_actions.svg?component'
import MenuBlocksIcon from '@/assets/icons/menu_blocks.svg?component'
import MenuDashboardIcon from '@/assets/icons/menu_dashboard.svg?component'
import MenuDrepsIcon from '@/assets/icons/menu_dreps.svg?component'
import MenuEpochsIcon from '@/assets/icons/menu_epochs.svg?component'
import MenuHoldersIcon from '@/assets/icons/menu_holders.svg?component'
import MenuPoolsIcon from '@/assets/icons/menu_pools.svg?component'
import MenuTokensIcon from '@/assets/icons/menu_tokens.svg?component'
import MenuTransactionsIcon from '@/assets/icons/menu_transactions.svg?component'
import MoreIcon from '@/assets/icons/more.svg?component'
import SearchIcon from '@/assets/icons/search.svg?component'
import WatchlistIcon from '@/assets/icons/watchlist.svg?component'

import { t } from '@/i18n'
import type { I18nKey } from '@/i18n'

type MenuItem = { name: I18nKey; icon: Component; route?: string }

// A route is added when its view is connected to the new navigation lifecycle.
const menuItems: MenuItem[] = [
  { name: 'dashboard', icon: MenuDashboardIcon, route: 'HomePage' },
  { name: 'pools.stake', icon: MenuPoolsIcon },
  { name: 'holders', icon: MenuHoldersIcon },
  { name: 'tokens', icon: MenuTokensIcon },
  { name: 'epochs', icon: MenuEpochsIcon },
  { name: 'blocks', icon: MenuBlocksIcon },
  { name: 'transactions', icon: MenuTransactionsIcon },
  { name: 'gov_actions', icon: MenuGovActionsIcon },
  { name: 'dreps', icon: MenuDrepsIcon },
]

const navbarItems: MenuItem[] = [
  { name: 'home', icon: HomeIcon, route: 'HomePage' },
  { name: 'watchlist', icon: WatchlistIcon },
  { name: 'search', icon: SearchIcon },
  { name: 'more', icon: MoreIcon },
]
</script>

<template>
  <aside class="lg:fixed lg:top-18 lg:bottom-0 lg:z-60 lg:overflow-y-auto lg:overscroll-contain">
    <nav
      :aria-label="t('menu')"
      class="fixed right-2 bottom-0 left-2 z-70 h-17 rounded-t-4xl bg-fuchsia-100/50 p-1 text-2xs sm:hidden dark:bg-slate-900/70">
      <div
        class="grid grid-cols-4 overflow-hidden rounded-4xl p-1 shadow-glass inset-shadow-glass shadow-sky-50 inset-shadow-white backdrop-filter-[url(#gaussian-blur)_saturate(1.2)] dark:shadow-gray-900 dark:inset-shadow-gray-800">
        <component
          :is="item.route ? RouterLink : 'button'"
          v-for="item of navbarItems"
          :key="item.name"
          :to="item.route ? { name: item.route } : undefined"
          :type="item.route ? undefined : 'button'"
          class="group relative flex min-w-0 flex-col items-center rounded-[1.25rem] pt-1 text-center leading-5 aria-[current=page]:bg-white/70 aria-[current=page]:text-sky-500 dark:aria-[current=page]:bg-gray-800/70 dark:aria-[current=page]:text-cyan-400">
          <component :is="item.icon" class="size-5 text-sky-500 dark:text-cyan-400" />
          <span class="max-w-full truncate px-2">{{ t(item.name) }}</span>
        </component>
      </div>
    </nav>

    <nav
      :aria-label="t('menu')"
      class="fixed right-0 bottom-0 left-0 z-70 hidden h-14 items-center justify-evenly gap-2 bg-linear-to-b from-sky-50/90 to-fuchsia-50/90 text-2xs shadow-blur shadow-sky-50 backdrop-filter-[url(#gaussian-blur)_saturate(1.2)] sm:flex lg:relative lg:inset-auto lg:h-auto lg:min-h-full lg:w-64 lg:flex-col lg:items-stretch lg:justify-start lg:gap-0 lg:bg-none lg:py-8 lg:text-s lg:shadow-none lg:backdrop-filter-none dark:from-gray-900/90 dark:to-gray-800/90 dark:shadow-gray-900">
      <component
        :is="item.route ? RouterLink : 'button'"
        v-for="item of menuItems"
        :key="item.name"
        :to="item.route ? { name: item.route } : undefined"
        :type="item.route ? undefined : 'button'"
        :title="t(item.name)"
        class="group relative min-w-0 flex-1 items-center gap-3 text-center aria-[current=page]:text-sky-600 lg:m-2 lg:mx-6 lg:flex lg:flex-none lg:rounded-xl lg:p-2 lg:text-left lg:hover:bg-sky-300/10 lg:aria-[current=page]:bg-sky-500 lg:aria-[current=page]:text-white dark:aria-[current=page]:text-cyan-400 dark:lg:hover:bg-gray-800/50 dark:lg:aria-[current=page]:text-white">
        <component
          :is="item.icon"
          class="mx-auto mt-1.5 size-7 text-blue-500 group-aria-[current=page]:my-0.5 group-aria-[current=page]:size-8 group-aria-[current=page]:text-sky-500 lg:m-0 lg:ml-4 lg:size-8 lg:p-px lg:group-aria-[current=page]:text-white dark:text-sky-500 dark:group-aria-[current=page]:text-cyan-400 dark:lg:group-aria-[current=page]:text-white" />
        <span class="block truncate lg:whitespace-normal">{{ t(item.name) }}</span>
        <div
          aria-hidden="true"
          class="mt-0.5 hidden h-1 bg-sky-500 group-aria-[current=page]:block lg:group-aria-[current=page]:hidden dark:bg-cyan-400" />
      </component>
    </nav>
  </aside>
</template>
