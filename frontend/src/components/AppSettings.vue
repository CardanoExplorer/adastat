<template>
  <Teleport to="body">
    <div :inert="isPreparing" class="pointer-events-none fixed inset-0 z-80 overflow-hidden">
      <Transition
        :css="animate"
        enter-from-class="opacity-0"
        enter-active-class="ease-in-out motion-safe:duration-300"
        leave-to-class="opacity-0"
        leave-active-class="pointer-events-none ease-in-out motion-safe:duration-300">
        <div
          v-if="modal === 'settings'"
          data-settings-backdrop
          aria-hidden="true"
          class="pointer-events-auto absolute inset-0 sm:backdrop-brightness-50"
          @click="closeModal" />
      </Transition>
      <Transition
        :css="animate"
        enter-from-class="scale-120 opacity-0 sm:transform-[perspective(10rem)_rotateY(-90deg)]"
        enter-active-class="ease-in-out motion-safe:duration-300"
        leave-to-class="scale-120 opacity-0 sm:transform-[perspective(10rem)_rotateY(-90deg)]"
        leave-active-class="pointer-events-none ease-in-out motion-safe:duration-300"
        @before-leave="deactivatePanel">
        <div
          v-if="modal === 'settings'"
          class="pointer-events-auto absolute inset-0 bg-sky-50/90 backdrop-blur-xs sm:left-auto sm:w-90 sm:bg-transparent sm:backdrop-brightness-200 lg:w-100 dark:bg-gray-900/90 dark:sm:bg-transparent">
          <aside
            id="settings-panel"
            ref="settingsPanel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            class="absolute inset-0 scrollbar overscroll-none sm:left-auto sm:[direction:rtl]"
            :class="{ 'sm:scrollbar-thin': thinScrollbar }"
            @mousemove="setThinScrollbar"
            @mouseleave="thinScrollbar = false"
            @keydown="handleKeydown">
            <div
              class="min-h-full px-2 pb-2 sm:w-90 sm:bg-sky-50/90 sm:px-3 sm:[direction:ltr] md:px-4 lg:w-100 dark:sm:bg-gray-900/90">
              <div
                class="sticky top-0 z-1 -mx-2 mb-6 bg-sky-50 pt-6 shadow-blur shadow-sky-50 sm:m-0 sm:p-0 dark:bg-gray-900 dark:shadow-gray-900">
                <div
                  aria-hidden="true"
                  class="absolute top-0 left-0 h-11 w-full bg-linear-to-b from-fuchsia-100/80 to-sky-50 sm:hidden dark:from-sky-950/80 dark:to-gray-900" />
                <div
                  aria-hidden="true"
                  class="-mx-3 hidden h-1 bg-linear-to-r from-violet-400 to-sky-300 sm:block md:-mx-4 dark:from-violet-500 dark:to-sky-500" />
                <div class="relative flex h-10 items-center sm:h-16 md:h-20">
                  <h2 id="settings-title" class="mx-auto text-lg">{{ t('settings') }}</h2>
                  <button
                    ref="closeButton"
                    type="button"
                    :aria-label="t('close')"
                    class="absolute left-6 size-10 rounded-md bg-sky-100 py-3 text-slate-700 hover:bg-sky-200/50 sm:right-2 sm:left-auto dark:bg-gray-800/50 dark:text-gray-300 dark:hover:bg-gray-800"
                    @click="closeModal">
                    <ChevronIcon aria-hidden="true" class="mx-auto size-4 rotate-180 sm:hidden" />
                    <CloseIcon
                      aria-hidden="true"
                      class="mx-auto hidden size-4 stroke-2 sm:block pointer-fine:sm:hidden" />
                    <span aria-hidden="true" class="hidden text-center text-s leading-4 pointer-fine:sm:block"
                      >Esc</span
                    >
                  </button>
                </div>
              </div>

              <AppSettingsAccordion :icon="LanguageIcon" :title="t('language')" :desc="t('language.desc')">
                <button
                  v-for="locale of locales"
                  :key="locale.code"
                  type="button"
                  :lang="locale.code"
                  :aria-pressed="locale.code === displayedLocale.code"
                  :data-language="locale.code"
                  class="mb-4 flex min-h-8 w-full items-center gap-2 rounded text-left text-s first:mt-6 md:first:mt-8"
                  :class="{
                    'sm:hover:*:last:bg-white dark:sm:hover:*:last:bg-gray-700': locale.code !== displayedLocale.code,
                  }"
                  @click="changeLanguage(locale.code).catch(console.error)">
                  <span class="flex min-w-0 flex-1 items-center gap-1">
                    <span class="truncate">{{ locale.title }}</span>
                    <CheckIcon
                      v-if="locale.code === displayedLocale.code"
                      aria-hidden="true"
                      class="mr-2 size-4 shrink-0 stroke-2 text-violet-400" />
                  </span>
                  <span
                    aria-hidden="true"
                    class="flex h-8 items-center rounded-md bg-white/80 px-3 dark:bg-gray-700/50"
                    :class="{
                      'ring-2 ring-violet-400 ring-offset-4 ring-offset-sky-50 sm:ring-offset-indigo-100 dark:ring-offset-gray-900 dark:sm:ring-offset-gray-800':
                        locale.code === displayedLocale.code,
                    }">
                    {{ locale.short }}
                  </span>
                </button>
              </AppSettingsAccordion>

              <AppSettingsAppearance />

              <AppSettingsAccordion :icon="CurrencyIcon" :title="t('currency')" :desc="t('currency.desc')">
                <button
                  v-for="currency of currencyOptions"
                  :key="currency.value"
                  type="button"
                  :aria-pressed="currency.value === activeCurrency"
                  :data-currency="currency.value"
                  class="mb-4 flex min-h-8 w-full items-center gap-2 rounded text-left text-s first:mt-6 md:first:mt-8"
                  :class="{
                    'sm:hover:*:last:bg-white dark:sm:hover:*:last:bg-gray-700': currency.value !== activeCurrency,
                  }"
                  @click="changeCurrency(currency.value).catch(console.error)">
                  <span aria-hidden="true" class="grid size-6 shrink-0 place-content-center overflow-hidden text-2xl">{{
                    currency.flag
                  }}</span>
                  <span class="flex min-w-0 flex-1 items-center gap-1">
                    <span class="truncate">{{ t(`currency.list.${currency.value}`) }} ({{ currency.sign }})</span>
                    <CheckIcon
                      v-if="currency.value === activeCurrency"
                      aria-hidden="true"
                      class="size-4 shrink-0 stroke-2 text-violet-400" />
                  </span>
                  <span
                    class="flex h-8 items-center rounded-md bg-white/80 px-3 dark:bg-gray-700/50"
                    :class="{
                      'ring-2 ring-violet-400 ring-offset-4 ring-offset-sky-50 sm:ring-offset-indigo-100 dark:ring-offset-gray-900 dark:sm:ring-offset-gray-800':
                        currency.value === activeCurrency,
                    }">
                    {{ currency.code }}
                  </span>
                </button>
              </AppSettingsAccordion>
              <AppSettingsFormats />
            </div>
          </aside>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch, watchPostEffect } from 'vue'

import CheckIcon from '@/assets/icons/check.svg?component'
import ChevronIcon from '@/assets/icons/chevron.svg?component'
import CloseIcon from '@/assets/icons/close.svg?component'
import CurrencyIcon from '@/assets/icons/coin.svg?component'
import LanguageIcon from '@/assets/icons/language.svg?component'

import { displayedLocale, t } from '@/i18n'
import currencies from '@/i18n/currencies'
import { activeCurrency, type Currency } from '@/i18n/currency'
import locales from '@/i18n/locales'
import { displayedPageStateId, loadError, useNavigation } from '@/router/navigation'
import { useModals } from '@/utils/modals'

import AppSettingsAccordion from '@/components/AppSettingsAccordion.vue'
import AppSettingsAppearance from '@/components/AppSettingsAppearance.vue'
import AppSettingsFormats from '@/components/AppSettingsFormats.vue'

const { isPreparing, changeLanguage, changeCurrency } = useNavigation()
const { modal, closeModal } = useModals()
const settingsPanel = useTemplateRef('settingsPanel')
const closeButton = useTemplateRef('closeButton')
const thinScrollbar = ref(false)
// Another modal or the recovery screen must replace Settings immediately.
const animate = computed(
  () => !isPreparing.value && !loadError.value && (modal.value === 'settings' || modal.value === undefined)
)
const currencyOptions = currencies.map((currency) => ({
  ...currency,
  value: currency.code.toLowerCase() as Currency,
  flag: String.fromCodePoint(...Array.from(currency.country.toUpperCase(), (letter) => letter.charCodeAt(0) + 127397)),
}))

let modalPageStateId: string | undefined
let trigger: HTMLElement | undefined

watch(
  modal,
  (value) => {
    if (value === 'settings') {
      thinScrollbar.value = false
      const focused = document.activeElement
      trigger = focused instanceof HTMLElement && focused.dataset.modalTrigger === 'settings' ? focused : undefined
    }
  },
  { flush: 'sync' }
)

watchPostEffect(() => {
  if (modal.value === 'settings') {
    modalPageStateId = displayedPageStateId.value
    if (!isPreparing.value && settingsPanel.value && !settingsPanel.value.contains(document.activeElement)) {
      closeButton.value?.focus({ preventScroll: true })
    }
  } else if (!isPreparing.value) {
    if (modal.value === undefined && modalPageStateId === displayedPageStateId.value) {
      const target = trigger?.getClientRects().length
        ? trigger
        : Array.from(document.querySelectorAll<HTMLElement>('[data-modal-trigger="settings"]')).find(
            (element) => element.getClientRects().length
          )
      target?.focus({ preventScroll: true })
    }
    modalPageStateId = undefined
    trigger = undefined
  }
})

const setThinScrollbar = (event: MouseEvent) => {
  const element = settingsPanel.value
  const panel = element?.parentElement
  if (element && panel) {
    thinScrollbar.value =
      event.clientX <= panel.getBoundingClientRect().left || element.clientWidth === element.offsetWidth
  }
}

const deactivatePanel = (element: Element) => {
  // This synchronous Vue hook also runs when CSS transitions are disabled.
  // Closing content must leave the tab order before the opener receives focus.
  const panel = element as HTMLElement
  panel.inert = true
  element.setAttribute('aria-hidden', 'true')
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeModal()
  } else if (event.key === 'Tab' && settingsPanel.value) {
    const controls = Array.from(
      settingsPanel.value.querySelectorAll<HTMLElement>('button:not([disabled]), select:not([disabled])')
    ).filter((element) => !element.closest('[inert]') && element.getClientRects().length)
    const first = controls[0],
      last = controls[controls.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
}
</script>
