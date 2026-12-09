<template>
  <div
    v-if="hasPrepared"
    id="page"
    :inert="isPreparing || modal !== undefined"
    :aria-busy="isPreparing"
    class="mx-auto flex min-h-dvh max-w-480 flex-col"
    :class="{ 'pb-20 lg:pb-0': !loadError, '**:outline-none': pointerFocus }"
    @pointerdown.capture="pointerFocus = true">
    <header v-if="!loadError" class="sticky top-0 z-70 mb-1 lg:m-0">
      <div
        aria-hidden="true"
        class="absolute inset-0 flex bg-sky-50 shadow-blur shadow-sky-50 sm:bg-transparent sm:backdrop-blur-sm dark:bg-gray-900 dark:shadow-gray-900 dark:sm:bg-transparent">
        <div
          class="-ml-40 hidden aspect-4/1 bg-radial-[farthest-side_at_100%_0] from-fuchsia-100/80 to-sky-50 sm:block dark:from-sky-950/80 dark:to-gray-900" />
        <div class="grow bg-linear-to-b from-fuchsia-100/80 to-sky-50 dark:from-sky-950/80 dark:to-gray-900" />
        <div
          class="hidden aspect-4/1 bg-radial-[farthest-side_at_0_0] from-fuchsia-100/80 to-sky-50 sm:block dark:from-sky-950/80 dark:to-gray-900" />
      </div>

      <div class="relative flex h-(--app-header-height) items-center px-2 sm:px-4 md:px-5 lg:px-10">
        <div class="flex min-w-fit pl-2 sm:p-0 md:w-50 lg:w-60">
          <PageLink :to="{ name: 'dashboard' }" title="AdaStat Cardano Explorer" class="shrink-0 rounded">
            <img :src="logoLight" alt="AdaStat Cardano Explorer" class="h-6 sm:h-8 dark:hidden" />
            <img :src="logoDark" alt="AdaStat Cardano Explorer" class="hidden h-6 sm:h-8 dark:block" />
            <div v-if="networkId !== 'mainnet'" class="absolute ml-25 font-alt text-s font-medium text-violet-400">
              {{ t(`network.${networkId}` as I18nKey) }}
            </div>
          </PageLink>
        </div>

        <div class="mx-auto flex max-w-400 min-w-0 grow items-center gap-2 text-xs lg:text-s xl:gap-3">
          <SyncedIndicator class="ml-auto sm:mr-auto" />

          <div class="hidden min-w-0 grow items-center justify-end gap-2.5 sm:flex xl:gap-4">
            <button
              type="button"
              data-modal-trigger="search"
              :aria-label="t('search')"
              aria-haspopup="dialog"
              :aria-expanded="modal === 'search'"
              aria-controls="search-panel"
              class="flex h-10 w-10 items-center rounded-md border border-sky-100 bg-white md:h-9 md:max-w-72 md:grow md:rounded-lg dark:border-gray-700 dark:bg-transparent"
              @click="openModal('search').catch(console.error)">
              <SearchIcon class="h-10 w-10 p-2.5 md:h-9" />
              <span class="hidden truncate md:block">{{ t('search') }}…</span>
              <kbd
                class="mr-1.5 ml-auto hidden rounded bg-sky-50 p-1 font-sans text-2xs whitespace-nowrap text-slate-600 md:block dark:bg-gray-800 dark:text-gray-400">
                {{ modifierKeyPrefix }} K
              </kbd>
            </button>

            <div
              class="order-first hidden h-10 min-w-0 items-center gap-3 rounded-md border border-sky-100 bg-white px-3 sm:flex md:order-0 md:h-11 md:rounded-lg lg:h-12 dark:border-gray-800 dark:bg-gray-800">
              <button
                type="button"
                data-modal-trigger="settings"
                :aria-label="t('currency')"
                aria-haspopup="dialog"
                :aria-expanded="modal === 'settings'"
                aria-controls="settings-panel"
                class="hidden size-6 rounded-full border lg:block"
                @click="openModal('settings').catch(console.error)">
                {{ currencySign }}
              </button>
              <div class="min-w-0 whitespace-nowrap text-slate-600 dark:text-gray-300">
                <div class="flex justify-between gap-3">
                  <span class="truncate" :title="t('ada_price')">{{ t('ada_price') }}</span>
                  <b
                    :aria-busy="adaPrice === undefined"
                    class="shrink-0 text-right font-medium text-slate-950 dark:text-gray-50"
                    :class="{
                      'blur-xs select-none motion-safe:animate-pulse': adaPrice === undefined,
                    }">
                    <span :aria-hidden="adaPrice === undefined">{{ adaPriceText }}</span>
                    <span v-if="adaPrice === undefined" class="sr-only">{{ displayedLocale.loading }}</span>
                  </b>
                </div>
                <div class="flex justify-between gap-3">
                  <span class="truncate" :title="t('market_cap')">{{ t('market_cap') }}</span>
                  <b
                    :aria-busy="marketCap === undefined"
                    class="shrink-0 text-right font-medium text-slate-950 dark:text-gray-50"
                    :class="{
                      'blur-xs select-none motion-safe:animate-pulse': marketCap === undefined,
                    }">
                    <span :aria-hidden="marketCap === undefined">{{ marketCapText }}</span>
                    <span v-if="marketCap === undefined" class="sr-only">{{ displayedLocale.loading }}</span>
                  </b>
                </div>
              </div>
            </div>

            <div
              class="relative hidden h-8 items-center rounded-md border border-sky-100 bg-white px-3 whitespace-nowrap outline-0 outline-offset-4 outline-sky-500 outline-dashed has-focus-visible:not-has-open:outline-2 lg:flex dark:border-gray-800 dark:bg-gray-800">
              <select
                :value="hasExplicitLanguage ? displayedLocale.code : ''"
                :aria-label="t('language')"
                class="absolute inset-0 w-full appearance-none opacity-0"
                @change="changeLanguage(($event.target as HTMLSelectElement).value)">
                <option v-if="!hasExplicitLanguage" value="" disabled>{{ displayedLocale.language }}</option>
                <option v-for="locale of locales" :key="locale.code" :value="locale.code" :lang="locale.code">
                  {{ locale.title }}
                </option>
              </select>
              {{ displayedLocale.title }}
            </div>

            <button
              type="button"
              :aria-label="t('appearance.theme')"
              @click="selectTheme(darkMode ? 'light' : 'dark')"
              class="mx-2 hidden size-12 rounded-lg p-3 hover:*:opacity-100 motion-safe:hover:*:scale-115 motion-safe:hover:*:-rotate-360 lg:block">
              <ThemeSwitcherIcon class="opacity-80 transition-[opacity,scale,rotate]" />
            </button>

            <button type="button" :aria-label="t('watchlist')" class="rounded-lg">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                class="size-11 opacity-80 transition-opacity hover:opacity-100 motion-safe:hover:*:last:scale-110 md:size-12"
                stroke-width="0.5"
                stroke="url(#gradient-orange)">
                <path d="M12 1C1 1 1 1 1 12S1 23 12 23s11 0 11-11S23 1 12 1" />
                <path d="M9 16.5l.6-3.2L7.2 11l3.3-.5 1.5-3 1.5 3 3.3.5-2.4 2.3.6 3.2L12 15Z" class="origin-center" />
              </svg>
            </button>

            <button
              type="button"
              data-modal-trigger="settings"
              :aria-label="t('settings')"
              aria-haspopup="dialog"
              :aria-expanded="modal === 'settings'"
              aria-controls="settings-panel"
              class="rounded-lg"
              @click="openModal('settings').catch(console.error)">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                class="size-11 opacity-80 transition-opacity hover:opacity-100 motion-safe:hover:*:last:scale-110 md:size-12"
                stroke-width="0.5"
                stroke="url(#gradient-sky)">
                <path d="M12 1C1 1 1 1 1 12S1 23 12 23s11 0 11-11S23 1 12 1" />
                <path
                  d="M7 12.5a.5.5 90 00.5.5 2 2 90 011.39 2.4.5.5 90 00.18.69l.87.5a.5.5 90 00.68-.18 2 2 90 012.77 0 .5.5 90 00.68.18l.87-.5a.5.5 90 00.18-.69A2 2 90 0116.5 13a.5.5 90 00.5-.5v-1a.5.5 90 00-.5-.5 2 2 90 01-1.38-2.39.5.5 90 00-.18-.69l-.87-.5a.5.5 90 00-.68.18 2 2 90 01-2.77 0 .5.5 90 00-.68-.18l-.87.5a.5.5 90 00-.19.69A2 2 90 017.5 11a.5.5 90 00-.5.5Zm3.5-1.5a1.8 1.8 90 11-.005.0075"
                  class="origin-center" />
              </svg>
            </button>
          </div>

          <button
            type="button"
            data-modal-trigger="settings"
            :aria-label="t('settings')"
            aria-haspopup="dialog"
            :aria-expanded="modal === 'settings'"
            aria-controls="settings-panel"
            class="size-11 p-3 text-slate-500 sm:hidden dark:text-gray-400"
            @click="openModal('settings').catch(console.error)">
            <SettingsIcon />
          </button>
        </div>
      </div>
    </header>
    <div
      :class="
        loadError
          ? 'flex grow'
          : 'relative flex grow flex-col justify-between gap-2 p-2 sm:gap-4 sm:p-4 md:gap-5 md:p-5 lg:gap-10 lg:p-10 lg:pl-70'
      ">
      <main
        :lang="loadError?.locale.code"
        :class="
          loadError
            ? 'mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4 py-8'
            : '@container'
        ">
        <RouterView :route="route" />
      </main>
      <footer v-if="!loadError" class="mt-20 flex justify-end">
        <PageLink
          :to="{ name: 'about' }"
          class="flex items-center gap-2 rounded text-s text-slate-600 underline dark:text-gray-400">
          <InfoIcon class="size-4" />
          {{ t('about.adastat') }}
        </PageLink>
      </footer>
    </div>

    <template v-if="!loadError">
      <div
        aria-hidden="true"
        class="pointer-events-none fixed top-20 bottom-0 -ml-60 hidden w-124 bg-radial-[farthest-side_at_50%_100%] from-fuchsia-100/90 lg:block dark:from-sky-700/10" />

      <MenuNavbar />
      <AppSettings />
      <Teleport to="body">
        <Transition
          :css="animateTopPanel"
          enter-from-class="opacity-0"
          enter-active-class="ease-out motion-safe:duration-300"
          leave-to-class="opacity-0"
          leave-active-class="pointer-events-none ease-out motion-safe:duration-300">
          <div
            v-if="topPanelOpen"
            aria-hidden="true"
            :inert="isPreparing"
            class="fixed inset-0 z-80 sm:backdrop-brightness-50"
            @click="closeModal" />
        </Transition>
        <Transition
          :css="animateTopPanel"
          enter-from-class="scale-120 opacity-0"
          enter-active-class="ease-out motion-safe:duration-300"
          leave-to-class="scale-120 opacity-0"
          :leave-active-class="topPanelOpen ? 'invisible' : 'pointer-events-none ease-out motion-safe:duration-300'">
          <SearchForm v-if="entry?.modal === 'search'" :key="entry.position" :position="entry.position" />
          <VoteDetailsModal
            v-else-if="entry?.modal === 'vote_details' && entry.vote"
            :key="`vote-${entry.position}`"
            :vote="entry.vote" />
        </Transition>
      </Teleport>
    </template>

    <svg aria-hidden="true" class="pointer-events-none invisible fixed top-0 left-0 size-0">
      <defs>
        <filter
          id="glass-refraction"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          primitiveUnits="objectBoundingBox"
          color-interpolation-filters="sRGB">
          <feOffset in="SourceGraphic" dx="-0.01" width="9%" result="leftInner" />
          <feOffset in="SourceGraphic" dx="0.01" x="91%" width="9%" result="rightInner" />
          <feOffset in="SourceGraphic" dx="-0.025" width="4%" result="leftMiddle" />
          <feOffset in="SourceGraphic" dx="0.025" x="96%" width="4%" result="rightMiddle" />
          <feOffset in="SourceGraphic" dx="-0.04" width="2%" result="leftOuter" />
          <feOffset in="SourceGraphic" dx="0.04" x="98%" width="2%" result="rightOuter" />
          <feMerge result="sides">
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="leftInner" />
            <feMergeNode in="rightInner" />
            <feMergeNode in="leftMiddle" />
            <feMergeNode in="rightMiddle" />
            <feMergeNode in="leftOuter" />
            <feMergeNode in="rightOuter" />
          </feMerge>
          <feOffset in="sides" dy="-0.035" height="20%" result="topInner" />
          <feOffset in="sides" dy="0.035" y="80%" height="20%" result="bottomInner" />
          <feOffset in="sides" dy="-0.09" height="12%" result="topMiddle" />
          <feOffset in="sides" dy="0.09" y="88%" height="12%" result="bottomMiddle" />
          <feOffset in="sides" dy="-0.145" height="6%" result="topOuter" />
          <feOffset in="sides" dy="0.145" y="94%" height="6%" result="bottomOuter" />
          <feMerge>
            <feMergeNode in="sides" />
            <feMergeNode in="topInner" />
            <feMergeNode in="bottomInner" />
            <feMergeNode in="topMiddle" />
            <feMergeNode in="bottomMiddle" />
            <feMergeNode in="topOuter" />
            <feMergeNode in="bottomOuter" />
          </feMerge>
        </filter>
        <linearGradient id="gradient-orange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="currentColor" class="text-yellow-400" />
          <stop offset="1" stop-color="currentColor" class="text-orange-600 dark:text-orange-400" />
        </linearGradient>
        <linearGradient id="gradient-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="currentColor" class="text-violet-400" />
          <stop offset="1" stop-color="currentColor" class="text-sky-400 dark:text-sky-500" />
        </linearGradient>
      </defs>
    </svg>
  </div>
  <div
    v-if="hasPrepared && isPreparing"
    data-navigation-overlay
    :lang="activeLocale.code"
    role="status"
    class="fixed inset-0 z-90 overflow-hidden bg-sky-50/50 dark:bg-gray-900/60">
    <div
      class="absolute top-0 left-0 h-0.5 w-full bg-sky-500 motion-safe:animate-loadbar-indicator"
      aria-hidden="true" />
    <span class="sr-only">{{ activeLocale.loading }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView } from 'vue-router'

import InfoIcon from '@/assets/icons/info.svg?component'
import SearchIcon from '@/assets/icons/search.svg?component'
import SettingsIcon from '@/assets/icons/settings.svg?component'
import ThemeSwitcherIcon from '@/assets/icons/theme_switcher.svg?component'
import logoDark from '@/assets/images/adastat.dark.svg?url'
import logoLight from '@/assets/images/adastat.light.svg?url'

import { activeLocale, displayedLocale, hasExplicitLanguage, t, type I18nKey } from '@/i18n'
import currencies from '@/i18n/currencies'
import { activeCurrency } from '@/i18n/currency'
import locales from '@/i18n/locales'
import { hasPrepared, isScrollLocked, loadError, useNavigation } from '@/router/navigation'
import { formatCurrency, formatMarketCap, formatPrice } from '@/utils/formatter'
import { useModals } from '@/utils/modals'
import { darkMode, selectTheme } from '@/utils/settings'
import { indicatorTip } from '@/utils/socket'

import AppSettings from '@/components/AppSettings.vue'
import MenuNavbar from '@/components/MenuNavbar.vue'
import SearchForm from '@/components/SearchForm.vue'
import SyncedIndicator from '@/components/SyncedIndicator.vue'
import VoteDetailsModal from '@/components/VoteDetailsModal.vue'

const { route, isPreparing, changeLanguage } = useNavigation()
const { modal, entry, openModal, closeModal } = useModals()
const topPanelOpen = computed(() => modal.value === 'search' || modal.value === 'vote_details')
const animateTopPanel = computed(
  () => !isPreparing.value && !loadError.value && (topPanelOpen.value || modal.value === undefined)
)
const pointerFocus = ref(false)

const handleKeydown = (event: KeyboardEvent) => {
  pointerFocus.value = false
  if (hasPrepared.value && !loadError.value && !isPreparing.value && !event.isComposing) {
    const command = event.ctrlKey || event.metaKey
    const searchShortcut = command && !event.altKey && !event.shiftKey && event.code === 'KeyK'
    const settingsShortcut = !command && event.altKey && event.shiftKey && event.code === 'KeyS'
    if (searchShortcut || settingsShortcut) {
      event.preventDefault()
      if (!event.repeat) {
        void openModal(searchShortcut ? 'search' : 'settings').catch(console.error)
      }
    }
  }
}

// Navigation can leave focus on body, outside the page's event path.
onMounted(() => document.addEventListener('keydown', handleKeydown, true))
onUnmounted(() => document.removeEventListener('keydown', handleKeydown, true))

const currencySign = computed(() => currencies.find(({ code }) => code.toLowerCase() === activeCurrency.value)?.sign)
const modifierKeyPrefix = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
const networkId = import.meta.env.VITE_NETWORK_ID

const adaPrice = computed(() => {
  const rate = indicatorTip.value?.exchange_rate
  return rate === undefined ? undefined : formatCurrency(formatPrice(rate), activeCurrency.value)
})
const marketCap = computed(() => {
  const data = indicatorTip.value
  return data?.exchange_rate === undefined || data.circulating_supply === undefined
    ? undefined
    : formatCurrency(formatMarketCap(data.circulating_supply, data.exchange_rate), activeCurrency.value)
})
// Retain text only for the blurred skeleton; unavailable values stay hidden from assistive technology.
const adaPriceText = computed<string>((previous) => adaPrice.value ?? previous ?? '000000')
const marketCapText = computed<string>((previous) => marketCap.value ?? previous ?? '000000')

watch(
  () => hasPrepared.value && (isScrollLocked.value || modal.value !== undefined),
  (locked, _previous, onCleanup) => {
    if (locked) {
      const body = document.body
      const { overflow, paddingRight } = body.style
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + scrollbarWidth}px`
      body.style.overflow = 'hidden'
      onCleanup(() => {
        body.style.overflow = overflow
        body.style.paddingRight = paddingRight
      })
    }
  },
  { flush: 'sync', immediate: true }
)
</script>
