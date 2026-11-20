<template>
  <section
    :id="`${name}-panel`"
    ref="panel"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="`${name}-title`"
    tabindex="-1"
    :inert="isPreparing"
    class="fixed inset-0 z-80 mx-auto flex scrollbar-thin flex-col overflow-hidden overscroll-none bg-sky-50/90 text-sm shadow-blur-xs shadow-slate-400 backdrop-blur-xs sm:bottom-auto sm:max-h-4/5 sm:w-300 sm:max-w-[80vw] sm:overflow-visible sm:rounded-b-3xl sm:backdrop-brightness-200 dark:bg-gray-900/90 dark:shadow-sky-800">
    <div class="flex min-h-0 flex-1 flex-col">
      <header
        class="relative z-2 shrink-0 bg-sky-50 pt-6 pb-4 shadow-blur shadow-sky-50 sm:mx-auto sm:w-4/5 sm:pt-10 sm:pb-0 dark:bg-gray-900 dark:shadow-gray-900">
        <div
          aria-hidden="true"
          class="absolute inset-x-0 top-0 h-11 bg-linear-to-b from-fuchsia-100/80 to-sky-50 sm:hidden dark:from-sky-950/80 dark:to-gray-900" />
        <div class="relative flex h-10 items-center" :class="{ 'mb-6 sm:hidden': $slots.header }">
          <h2 :id="`${name}-title`" class="mx-auto text-lg sm:mx-0">{{ title }}</h2>
          <button
            type="button"
            :aria-label="t('close')"
            class="absolute left-6 size-10 rotate-180 rounded-md bg-sky-100 p-3 text-slate-700 sm:hidden dark:bg-gray-800/50 dark:text-gray-300"
            @click="closeModal">
            <ChevronIcon aria-hidden="true" />
          </button>
        </div>
        <slot name="header" />
      </header>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 hidden h-20 bg-radial-[farthest-side_at_50%_100%] from-fuchsia-100 sm:block dark:from-sky-950" />
      <div
        ref="scroller"
        class="mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-6 sm:my-4 sm:-mr-6 sm:[scrollbar-color:var(--color-fuchsia-100)_transparent] sm:mask-[linear-gradient(to_bottom,transparent_0.5rem,black_1.5rem,black_calc(100%-1.5rem),transparent_calc(100%-0.5rem))] sm:pt-2 sm:pb-4 dark:sm:[scrollbar-color:var(--color-sky-900)_transparent]"
        @scroll.passive="saveScroll">
        <div class="mx-2 flex flex-1 flex-col sm:ml-[calc(min(60rem,64vw)/8)] sm:w-[min(60rem,64vw)]">
          <slot />
          <ModalFooter />
        </div>
      </div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 z-1 shadow-blur shadow-sky-50 sm:hidden dark:shadow-gray-900" />
    </div>
    <button
      ref="desktopClose"
      type="button"
      :aria-label="t('close')"
      class="absolute top-3 -right-14 hidden size-10 rounded-md bg-fuchsia-50 py-3 text-slate-700 hover:bg-fuchsia-100 sm:block dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-sky-950"
      @click="closeModal">
      <CloseIcon aria-hidden="true" class="mx-auto size-4 rotate-180 stroke-2 pointer-fine:hidden" />
      <span aria-hidden="true" class="hidden text-center text-s leading-4 pointer-fine:block">Esc</span>
    </button>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import ChevronIcon from '@/assets/icons/chevron.svg?component'
import CloseIcon from '@/assets/icons/close.svg?component'

import { t } from '@/i18n'
import { isPreparing } from '@/router/navigation'
import { closeModal, useModalPanel } from '@/utils/modals'

import ModalFooter from '@/components/ModalFooter.vue'

const {
  name,
  title,
  triggerSelector,
  initialFocus,
  initialScrollTop = 0,
} = defineProps<{
  name: string
  title: string
  triggerSelector: string
  initialFocus?: (panel: HTMLElement) => void
  initialScrollTop?: number
}>()
const emit = defineEmits<{ scroll: [top: number] }>()
const panel = useTemplateRef('panel'),
  desktopClose = useTemplateRef('desktopClose'),
  scroller = useTemplateRef('scroller')

const focus = () => panel.value?.focus({ preventScroll: true })
const saveScroll = () => {
  if (scroller.value) {
    emit('scroll', scroller.value.scrollTop)
  }
}
const scrollToTop = () => {
  if (scroller.value) {
    scroller.value.scrollTop = 0
  }
}

useModalPanel(
  panel,
  () => {
    if (initialFocus && panel.value) {
      initialFocus(panel.value)
    } else if (desktopClose.value?.getClientRects().length) {
      desktopClose.value.focus({ preventScroll: true })
    } else {
      focus()
    }
  },
  triggerSelector
)

onMounted(() => {
  if (scroller.value) {
    scroller.value.scrollTop = initialScrollTop
  }
})
onBeforeUnmount(saveScroll)
defineExpose({ focus, scrollToTop })
</script>
