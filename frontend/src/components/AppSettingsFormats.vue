<template>
  <AppSettingsAccordion :icon="EarthIcon" :title="t('region_formats')" :desc="t('region_formats.desc')">
    <button
      type="button"
      role="switch"
      :aria-checked="timeZone === undefined"
      data-device-formats
      class="mt-8 flex w-full items-center gap-4 rounded text-left text-s"
      @click="timeZone = timeZone === undefined ? localTimeZone : undefined">
      <span class="flex-1">{{ t('use_device_settings') }}</span>
      <span aria-hidden="true" class="h-5 w-10 shrink-0 rounded-full bg-slate-50 dark:bg-gray-700">
        <span
          class="block size-5 rounded-full bg-linear-to-br from-violet-400 to-sky-400 ease-in-out motion-safe:duration-300 dark:from-violet-500 dark:to-sky-500"
          :class="timeZone === undefined ? 'translate-x-full' : 'opacity-30'" />
      </span>
    </button>

    <div class="mb-4 transition-opacity duration-300" :class="{ 'opacity-50': timeZone === undefined }">
      <label class="mt-6 flex items-center gap-4 text-s">
        <span>{{ t('timezone') }}</span>
        <span
          class="relative ml-auto flex h-10 max-w-2/3 min-w-0 items-center gap-2 rounded-md border border-sky-100 bg-white p-2 outline-0 outline-offset-4 outline-sky-500 outline-dashed has-focus-visible:not-has-open:outline-2 dark:border-gray-500 dark:bg-transparent">
          <select
            :value="timeZone ?? localTimeZone"
            :disabled="timeZone === undefined"
            data-format="timezone"
            class="peer absolute inset-0 z-1 w-full appearance-none bg-white px-3 opacity-0 open:min-w-max dark:bg-gray-800"
            @change="timeZone = ($event.target as HTMLSelectElement).value">
            <optgroup v-for="group of timeZoneOptions" :key="group.label" :label="t(group.label)">
              <option v-for="zone of group.options" :key="zone" :value="zone">{{ zone.replaceAll('/', ' / ') }}</option>
            </optgroup>
          </select>
          <span aria-hidden="true" class="min-w-0 flex-1 truncate">{{
            (timeZone ?? localTimeZone).replaceAll('/', ' / ')
          }}</span>
          <ChevronIcon
            aria-hidden="true"
            class="size-4 scale-x-75 rotate-90 ease-in-out motion-safe:duration-300 motion-safe:peer-open:rotate-270"
            stroke-width="1.3" />
        </span>
      </label>

      <label v-for="field of fields" :key="field.key" class="mt-4 flex items-center gap-4 text-s">
        <span>{{ t(`format.${field.key}`) }}</span>
        <span
          class="relative ml-auto flex h-10 max-w-2/3 min-w-0 items-center gap-2 rounded-md border border-sky-100 bg-white p-2 outline-0 outline-offset-4 outline-sky-500 outline-dashed has-focus-visible:not-has-open:outline-2 dark:border-gray-500 dark:bg-transparent">
          <select
            :value="field.model.value || field.defaultValue"
            :disabled="timeZone === undefined"
            :data-format="field.key"
            class="peer absolute inset-0 z-1 w-full appearance-none bg-white px-3 opacity-0 open:min-w-max dark:bg-gray-800"
            @change="field.model.value = ($event.target as HTMLSelectElement).value">
            <option v-for="option of field.options" :key="option.value" :value="option.value">{{ option.text }}</option>
          </select>
          <span aria-hidden="true" class="min-w-0 flex-1 truncate">{{ field.preview }}</span>
          <ChevronIcon
            aria-hidden="true"
            class="size-4 scale-x-75 rotate-90 ease-in-out motion-safe:duration-300 motion-safe:peer-open:rotate-270"
            stroke-width="1.3" />
        </span>
      </label>
    </div>
  </AppSettingsAccordion>
</template>

<script setup lang="ts">
import { computed, type Ref } from 'vue'

import ChevronIcon from '@/assets/icons/chevron.svg?component'
import EarthIcon from '@/assets/icons/earth.svg?component'

import { t } from '@/i18n'
import {
  currencyFormat,
  currencyFormats,
  dateFormat,
  dateFormats,
  localCurrencyFormat,
  localDateFormat,
  localNumberFormat,
  localTimeFormat,
  localTimeZone,
  localUnitFormat,
  numberFormat,
  numberFormats,
  timeFormat,
  timeFormats,
  timeZone,
  timeZones,
  unitFormat,
  unitFormats,
} from '@/i18n/formats'
import { formatDate, formatNumber, formatTime, formatToken, formatUnit } from '@/utils/formatter'

import AppSettingsAccordion from '@/components/AppSettingsAccordion.vue'

const timestamp = Date.now() / 1000
const timeZoneOptions = (() => {
  const regions = [
    'africa',
    'america',
    'antarctica',
    'arctic',
    'asia',
    'atlantic',
    'australia',
    'europe',
    'indian',
    'pacific',
    'other',
  ] as const
  return regions
    .map((region) => ({
      label: region === 'other' ? region : (`timezone.${region}` as const),
      options: timeZones.filter((zone) => {
        const continent = zone.split('/')[0]!.toLowerCase()
        return region === 'other' ? !regions.some((value) => value === continent) : continent === region
      }),
    }))
    .filter(({ options }) => options.length)
})()

type Field = {
  key: 'date' | 'time' | 'number' | 'currency' | 'unit'
  model: Ref<string>
  defaultValue: string
  preview: string
  options: { value: string; text: string }[]
}

const fields = computed<Field[]>(() => {
  const dateOptions = dateFormats.map((value) => ({ value: value as string, text: formatDate(timestamp, value) }))
  const defaultDate = dateOptions.find(({ value }) => value === localDateFormat)?.value ?? ''
  if (defaultDate === '') {
    dateOptions.unshift({ value: '', text: formatDate(timestamp, '') })
  }

  const numberOptions = numberFormats.map((value) => ({
    value: value as string,
    text: formatNumber(1234567.89, 2, 2, value),
  }))
  const defaultNumber = numberOptions.find(({ value }) => value === localNumberFormat)?.value ?? ''
  if (defaultNumber === '') {
    numberOptions.unshift({ value: '', text: formatNumber(1234567.89, 2, 2, '') })
  }

  return [
    { key: 'date', model: dateFormat, defaultValue: defaultDate, preview: formatDate(timestamp), options: dateOptions },
    {
      key: 'time',
      model: timeFormat,
      defaultValue: localTimeFormat,
      preview: formatTime(timestamp),
      options: timeFormats.map((value) => ({ value, text: formatTime(timestamp, value) })),
    },
    {
      key: 'number',
      model: numberFormat,
      defaultValue: defaultNumber,
      preview: formatNumber(1234567.89, 2, 2),
      options: numberOptions,
    },
    {
      key: 'currency',
      model: currencyFormat,
      defaultValue: localCurrencyFormat.value,
      preview: formatToken(999),
      options: currencyFormats.map((value) => ({ value, text: formatToken(999, '₳', value) })),
    },
    {
      key: 'unit',
      model: unitFormat,
      defaultValue: localUnitFormat,
      preview: formatUnit(196, t('abbr.data.gigabyte')),
      options: unitFormats.map((value) => ({ value, text: formatUnit(196, t('abbr.data.gigabyte'), value) })),
    },
  ]
})
</script>
