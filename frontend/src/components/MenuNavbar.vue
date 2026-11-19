<template>
  <aside
    ref="aside"
    class="top-18 bottom-0 overscroll-none lg:fixed lg:z-60 lg:scrollbar lg:mask-[linear-gradient(to_bottom,black,black_calc(100%-1.5rem),transparent_calc(100%-0.5rem))]"
    :class="{ 'lg:scrollbar-thin': thinScrollbar }"
    @mousemove="setThinScrollbar"
    @mouseleave="thinScrollbar = false">
    <nav
      :aria-label="t('menu')"
      class="fixed right-2 bottom-0 left-2 z-70 h-17 rounded-t-4xl bg-fuchsia-100/50 p-1 text-2xs sm:hidden dark:bg-slate-900/70">
      <div
        ref="navbar"
        class="grid grid-cols-4 overflow-hidden rounded-4xl p-1 shadow-glass inset-shadow-glass shadow-sky-50 inset-shadow-white backdrop-filter-[url(#gaussian-blur)_saturate(1.2)] dark:shadow-gray-900 dark:inset-shadow-gray-800">
        <component
          :is="item.route ? PageLink : 'button'"
          v-for="item of navbarItems"
          :key="item.name"
          :to="item.route ? { name: item.route } : undefined"
          :type="item.route ? undefined : 'button'"
          class="relative z-1 flex flex-col items-center pt-1 text-center leading-5">
          <div
            v-if="item.isActive"
            aria-hidden="true"
            class="absolute inset-x-0 top-0 h-11 rounded-[1.25rem] bg-white/70 motion-safe:animate-navbar-indicator dark:bg-gray-800/70"
            :style="navbarIndicatorStyle"
            @animationend="navbarIndicatorStyle = undefined" />
          <component :is="item.icon" class="z-1 size-5 text-sky-500 dark:text-cyan-400" />
          <span class="z-1 max-w-full truncate px-2" :class="{ 'text-sky-500 dark:text-cyan-400': item.isActive }">
            {{ t(item.name) }}
          </span>
        </component>
      </div>
    </nav>

    <nav
      :aria-label="t('menu')"
      class="fixed bottom-0 left-0 z-70 hidden h-14 w-full justify-evenly gap-2 bg-linear-to-b from-sky-50/90 to-fuchsia-50/90 text-2xs leading-(--text-xs--line-height) shadow-blur shadow-sky-50 backdrop-filter-[url(#gaussian-blur)_saturate(1.2)] sm:flex lg:relative lg:h-auto lg:min-h-full lg:w-64 lg:flex-col lg:justify-start lg:bg-none lg:py-8 lg:text-s lg:shadow-none lg:backdrop-filter-none dark:from-gray-900/90 dark:to-gray-800/90 dark:shadow-gray-900">
      <component
        :is="item.route ? PageLink : 'button'"
        v-for="item of menuItems"
        :key="item.name"
        :to="item.route ? { name: item.route } : undefined"
        :type="item.route ? undefined : 'button'"
        :title="t(item.name)"
        class="flex flex-col items-center overflow-hidden p-0 text-center whitespace-nowrap lg:m-2 lg:mx-6 lg:flex-row lg:gap-3 lg:rounded-xl lg:p-2 lg:text-left lg:whitespace-normal"
        :class="
          item.isActive
            ? 'text-sky-600 lg:bg-sky-500 lg:text-white dark:text-cyan-400 dark:lg:text-white'
            : 'lg:hover:bg-sky-300/10 dark:lg:hover:bg-gray-800/50'
        ">
        <component
          :is="item.icon"
          class="mx-auto my-0.5 lg:m-0 lg:ml-4 lg:size-8"
          :class="
            item.isActive
              ? 'size-8 text-sky-500 lg:text-white dark:text-cyan-400 dark:lg:text-white'
              : 'mt-1.5 size-7 text-blue-500 lg:p-px dark:text-sky-500'
          " />
        <span>{{ t(item.name) }}</span>
        <Transition enter-from-class="scale-0" enter-active-class="ease-in-out motion-safe:duration-300">
          <div
            v-if="item.isActive"
            aria-hidden="true"
            class="mt-0.5 h-1 w-full shrink-0 bg-sky-500 lg:hidden dark:bg-cyan-400" />
        </Transition>
      </component>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { Component } from 'vue'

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
import { useNavigation } from '@/router/useNavigation'

import PageLink from '@/components/PageLink.vue'

type MenuItem = { name: I18nKey; icon: Component; route?: string }

const { route } = useNavigation()

const withActiveState = (items: MenuItem[]) => {
  return computed(() =>
    items.map((item) => ({
      ...item,
      isActive: item.route !== undefined && item.route === route.value.name,
    }))
  )
}

// A route is added when its view is connected to the new navigation lifecycle.
const menuItems = withActiveState([
  { name: 'dashboard', icon: MenuDashboardIcon, route: 'HomePage' },
  { name: 'pools.stake', icon: MenuPoolsIcon },
  { name: 'holders', icon: MenuHoldersIcon },
  { name: 'tokens', icon: MenuTokensIcon },
  { name: 'epochs', icon: MenuEpochsIcon },
  { name: 'blocks', icon: MenuBlocksIcon, route: 'blocks' },
  { name: 'transactions', icon: MenuTransactionsIcon },
  { name: 'gov_actions', icon: MenuGovActionsIcon, route: 'gov_actions' },
  { name: 'dreps', icon: MenuDrepsIcon },
])

const navbarItems = withActiveState([
  { name: 'home', icon: HomeIcon, route: 'HomePage' },
  { name: 'watchlist', icon: WatchlistIcon },
  { name: 'search', icon: SearchIcon },
  { name: 'more', icon: MoreIcon },
])

const navbar = useTemplateRef('navbar')
const navbarIndicatorStyle = ref<{
  '--from-left': string
  '--from-right': string
  '--via-left'?: string
  '--via-right'?: string
}>()

watch(
  () => navbarItems.value.findIndex((item) => item.isActive),
  (index, previousIndex) => {
    const item = navbar.value?.children[index]
    const previousItem = navbar.value?.children[previousIndex]

    if (item && previousItem) {
      const { left, right } = previousItem.getBoundingClientRect()
      const { left: nextLeft, right: nextRight } = item.getBoundingClientRect()
      const leftOffset = `${left - nextLeft}px`
      const rightOffset = `${nextRight - right}px`

      navbarIndicatorStyle.value =
        left < nextLeft
          ? { '--from-left': leftOffset, '--from-right': rightOffset, '--via-left': leftOffset }
          : { '--from-left': leftOffset, '--from-right': rightOffset, '--via-right': rightOffset }
    } else {
      navbarIndicatorStyle.value = undefined
    }
  }
)

const aside = useTemplateRef('aside')
const thinScrollbar = ref(false)

const setThinScrollbar = (event: MouseEvent) => {
  const element = aside.value
  if (element) {
    thinScrollbar.value =
      event.clientX - element.getBoundingClientRect().left >= element.clientWidth ||
      element.clientWidth === element.offsetWidth
  }
}
</script>
