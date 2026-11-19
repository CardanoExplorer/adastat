<template>
  <div v-if="tabs.length" class="min-w-0">
    <component
      :is="activeTab.icon"
      v-if="activeTab?.icon"
      aria-hidden="true"
      class="pointer-events-none fixed top-1/4 right-4 z-10 h-1/2 stroke-[1.4] text-slate-700 opacity-1 sm:right-8 md:right-10 lg:right-[max(5rem,50%-55rem)] dark:text-gray-400" />
    <div
      ref="tabList"
      role="tablist"
      :aria-label="label"
      aria-orientation="horizontal"
      data-tab-bar
      class="-mx-2 -mt-2 mb-4 scrollbar-thin overflow-x-auto px-2 sm:mb-5 md:mb-6">
      <div role="presentation" class="flex min-w-max border-b border-sky-200 pt-2 select-none dark:border-gray-800">
        <button
          v-for="item in tabs"
          :id="`${id}-tab-${item.id}`"
          :key="item.id"
          type="button"
          role="tab"
          :aria-selected="item.id === selectedTab"
          :aria-controls="`${id}-panel-${item.id}`"
          :aria-busy="item.id === loadingTab"
          class="group relative shrink-0 rounded-t-md -outline-offset-2 hover:bg-sky-300/10 dark:hover:bg-gray-800/50"
          :class="{ 'text-slate-600 dark:text-gray-400': item.id !== tab && item.id !== loadingTab }"
          @click="selectTab(item.id)"
          @focus="revealTab($event.currentTarget as HTMLElement)">
          <span class="flex flex-col items-center gap-0.5 p-2 text-s sm:flex-row sm:gap-2 sm:p-3 md:p-4">
            <span v-if="item.icon || item.id === loadingTab" aria-hidden="true" class="size-5">
              <SpinnerIcon
                v-if="item.id === loadingTab"
                class="stroke-2 p-0.5 text-blue-500 motion-safe:animate-spin dark:text-gray-100" />
              <component
                :is="item.icon"
                v-else
                :class="{ 'text-blue-500 dark:text-gray-100': item.id === selectedTab }" />
            </span>
            {{ t(item.name) }}
            <span v-if="item.id === loadingTab" class="sr-only">{{ displayedLocale.loading }}</span>
          </span>
          <span
            aria-hidden="true"
            class="pointer-events-none block h-0.5 rounded-full bg-blue-400 ease-in-out motion-safe:duration-150 dark:bg-sky-600"
            :class="{ 'scale-x-0 motion-safe:group-hover:scale-x-60': item.id !== selectedTab }" />
        </button>
      </div>
    </div>
    <div class="relative">
      <div
        v-for="item in tabs"
        :id="`${id}-panel-${item.id}`"
        :key="item.id"
        role="tabpanel"
        :aria-labelledby="`${id}-tab-${item.id}`"
        :aria-busy="loadingTab !== undefined && (item.id === tab || item.id === loadingTab)"
        :inert="loadingTab !== undefined"
        :hidden="item.id !== tab"
        tabindex="0"
        :class="item.contentClass">
        <slot v-if="item.id === tab" :name="item.id" />
      </div>
      <div
        v-if="loadingTab !== undefined && tab !== undefined"
        aria-hidden="true"
        data-tab-overlay
        class="absolute inset-0 z-10 rounded-md bg-slate-950/20 dark:bg-gray-950/40" />
    </div>
  </div>
</template>

<script setup lang="ts" generic="Id extends string">
import { computed, useId, useTemplateRef, watchPostEffect, type Component } from 'vue'

import SpinnerIcon from '@/assets/icons/spinner.svg?component'

import { displayedLocale, t, type I18nKey } from '@/i18n'

export interface Tab<Id extends string = string> {
  id: Id
  name: I18nKey
  icon?: Component
  contentClass?: string
}

const { tabs, tab, loadingTab } = defineProps<{
  tabs: readonly Tab<Id>[]
  tab?: Id
  loadingTab?: Id
  label: string
}>()
const emit = defineEmits<{ select: [id: Id] }>()
const id = useId()
const tabList = useTemplateRef('tabList')
const activeTab = computed(() => tabs.find((item) => item.id === tab))
const selectedTab = computed(() => tab ?? loadingTab)

const selectTab = (id: Id) => {
  if (id !== (loadingTab ?? tab)) {
    emit('select', id)
  }
}

const revealTab = (button: HTMLElement) => {
  const list = tabList.value
  if (list) {
    const bounds = list.getBoundingClientRect()
    const target = button.getBoundingClientRect()
    const left = target.left < bounds.left ? target.left - bounds.left : Math.max(0, target.right - bounds.right)
    // Reveal horizontal overflow without changing the page's navigation scroll target.
    list.scrollBy({ left, behavior: 'instant' })
  }
}

watchPostEffect(() => {
  const selectedId = selectedTab.value
  const selected = Array.from(tabList.value?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []).find(
    (button) => button.id === `${id}-tab-${selectedId}`
  )
  if (selected) {
    revealTab(selected)
  }
})
</script>
