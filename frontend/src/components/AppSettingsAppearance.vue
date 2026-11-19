<template>
  <AppSettingsAccordion :icon="AppearanceIcon" :title="t('appearance')" :desc="t('appearance.desc')">
    <div class="mt-10 flex items-center justify-center gap-2 text-sm text-slate-500 capitalize dark:text-gray-400">
      <span class="h-px flex-1 bg-linear-to-r to-slate-600 dark:to-gray-400" />
      {{ t('appearance.theme') }}
      <span class="h-px flex-1 bg-linear-to-l to-slate-600 dark:to-gray-400" />
    </div>
    <div class="grid grid-cols-3 gap-3 pt-10">
      <button
        v-for="theme of themes"
        :key="theme"
        type="button"
        :data-theme="theme"
        :aria-pressed="appTheme === theme"
        class="self-start rounded-md text-s hover:*:opacity-100"
        @click="selectTheme(theme)">
        <span
          aria-hidden="true"
          class="flex h-25 rounded-md"
          :class="
            appTheme === theme
              ? 'ring-2 ring-violet-400 ring-offset-4 ring-offset-sky-50 sm:ring-offset-indigo-100 dark:ring-offset-gray-900 dark:sm:ring-offset-gray-800'
              : 'opacity-90'
          ">
          <span
            v-for="preview of theme === 'system' ? ['light', 'dark'] : [theme]"
            :key="preview"
            class="flex-1 overflow-hidden first:rounded-l-md last:rounded-r-md"
            :class="preview === 'light' ? 'bg-sky-50' : 'bg-gray-900'">
            <span
              class="block h-full border p-3"
              :class="[
                theme === 'system' ? 'w-[200%]' : 'w-full',
                theme === 'system' && preview === 'dark' ? '-ml-[100%]' : '',
                preview === 'light' ? 'border-sky-100 dark:border-gray-800' : 'border-gray-900',
              ]">
              <span
                class="mx-1.5 my-2 block h-2 rounded-xs"
                :class="preview === 'light' ? 'bg-slate-300' : 'bg-gray-600'" />
              <span
                class="block rounded-md border"
                :class="preview === 'light' ? 'border-sky-100 bg-white' : 'border-gray-800 bg-gray-800'">
                <span
                  v-for="line in 3"
                  :key="line"
                  class="m-2 block h-2 rounded-xs"
                  :class="preview === 'light' ? 'bg-slate-300' : 'bg-gray-600'" />
              </span>
            </span>
          </span>
        </span>
        <span class="flex items-center justify-center gap-1" :class="appTheme === theme ? 'mt-3' : 'mt-1.5'">
          {{ t(`appearance.theme.${theme}`) }}
          <CheckIcon v-if="appTheme === theme" aria-hidden="true" class="size-4 stroke-2 text-violet-400" />
        </span>
      </button>
    </div>

    <template v-if="networkId === 'mainnet'">
      <div class="mt-8 flex items-center justify-center gap-2 text-sm text-slate-500 capitalize dark:text-gray-400">
        <span class="h-px flex-1 bg-linear-to-r to-slate-600 dark:to-gray-400" />
        {{ t('appearance.ui') }}
        <span class="h-px flex-1 bg-linear-to-l to-slate-600 dark:to-gray-400" />
      </div>
      <div class="grid grid-cols-2 gap-3 pt-10">
        <button
          v-for="ui of ['classic', 'modern'] as const"
          :key="ui"
          type="button"
          :data-ui="ui"
          :aria-pressed="ui === 'modern'"
          class="self-start rounded-md text-s hover:*:opacity-100"
          @click="ui === 'classic' && switchToClassicUI()">
          <span
            aria-hidden="true"
            class="block border border-sky-100 bg-sky-50 p-3 dark:border-gray-900 dark:bg-gray-900"
            :class="
              ui === 'modern'
                ? 'rounded-md ring-2 ring-violet-400 ring-offset-4 ring-offset-sky-50 sm:ring-offset-indigo-100 dark:ring-offset-gray-900 dark:sm:ring-offset-gray-800'
                : 'opacity-90'
            ">
            <span
              class="block border border-sky-100 bg-white dark:border-gray-800 dark:bg-gray-800"
              :class="{ 'rounded-md': ui === 'modern' }">
              <span class="m-2 flex">
                <span class="mr-2 size-6 bg-slate-300 dark:bg-gray-600" :class="{ 'rounded-md': ui === 'modern' }" />
                <span class="flex-1">
                  <span
                    class="mb-2 block h-2 bg-slate-300 dark:bg-gray-600"
                    :class="{ 'rounded-xs': ui === 'modern' }" />
                  <span class="block h-2 bg-slate-300 dark:bg-gray-600" :class="{ 'rounded-xs': ui === 'modern' }" />
                </span>
              </span>
              <span class="m-2 block h-2 bg-slate-300 dark:bg-gray-600" :class="{ 'rounded-xs': ui === 'modern' }" />
            </span>
          </span>
          <span class="flex items-center justify-center gap-1" :class="ui === 'modern' ? 'mt-3' : 'mt-1.5'">
            {{ t(`appearance.ui.${ui}`) }}
            <CheckIcon v-if="ui === 'modern'" aria-hidden="true" class="size-4 stroke-2 text-violet-400" />
          </span>
        </button>
      </div>
    </template>

    <div class="mt-8 flex items-center justify-center gap-2 text-sm text-slate-500 capitalize dark:text-gray-400">
      <span class="h-px flex-1 bg-linear-to-r to-slate-600 dark:to-gray-400" />
      {{ t('appearance.trendcolors') }}
      <span class="h-px flex-1 bg-linear-to-l to-slate-600 dark:to-gray-400" />
    </div>
    <button
      v-for="scheme of trendSchemes"
      :key="scheme.class"
      type="button"
      :aria-pressed="trendColors === scheme.id"
      :data-trend-colors="scheme.id"
      class="mb-4 flex min-h-8 w-full items-center gap-2 rounded text-left text-s"
      :class="{
        'mt-6 md:mt-8': scheme.id === 0,
        'sm:hover:*:last:bg-white dark:sm:hover:*:last:bg-gray-700': trendColors !== scheme.id,
      }"
      @click="selectTrendColors(scheme.id)">
      <span class="flex min-w-0 flex-1 items-center gap-1">
        <span class="truncate">{{ t(`appearance.trendcolors.${scheme.id}`) }}</span>
        <CheckIcon
          v-if="trendColors === scheme.id"
          aria-hidden="true"
          class="size-4 shrink-0 stroke-2 text-violet-400" />
      </span>
      <span
        aria-hidden="true"
        class="flex h-8 items-center gap-0.5 rounded-md bg-white/80 px-3 dark:bg-gray-700/50"
        :class="{
          'ring-2 ring-violet-400 ring-offset-4 ring-offset-sky-50 sm:ring-offset-indigo-100 dark:ring-offset-gray-900 dark:sm:ring-offset-gray-800':
            trendColors === scheme.id,
        }">
        <ArrowIcon class="h-3 rotate-90 stroke-3" :class="scheme.up" />
        <ArrowIcon class="h-3 rotate-270 stroke-3" :class="scheme.down" />
      </span>
    </button>
  </AppSettingsAccordion>
</template>

<script setup lang="ts">
import AppearanceIcon from '@/assets/icons/appearance.svg?component'
import ArrowIcon from '@/assets/icons/arrow.svg?component'
import CheckIcon from '@/assets/icons/check.svg?component'

import { t } from '@/i18n'
import { appTheme, selectTheme, selectTrendColors, themes, trendColors, trendSchemes } from '@/utils/settings'

import AppSettingsAccordion from '@/components/AppSettingsAccordion.vue'

const networkId = import.meta.env.VITE_NETWORK_ID

const switchToClassicUI = () => {
  localStorage.setItem('ui', 'classic')
  window.location.href = '/'
}
</script>
