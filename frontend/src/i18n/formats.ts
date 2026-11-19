import { type Ref, computed, ref, watch } from 'vue'

import { readPreference, writePreference } from '@/utils/settings'

import { type Currency, activeCurrency } from './currency'

export const localTimeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone
export const timeZones = (() => {
  let supported: string[] = []
  try {
    supported = Intl.supportedValuesOf('timeZone')
  } catch {
    // Older browsers can still use their own time zone and UTC.
  }
  return [...new Set([...supported, localTimeZone, 'UTC'])].sort()
})()
export const timeZone = ref<string>()
export const dateFormats = [
  'DD.MM.YYYY',
  'MM/DD/YYYY',
  'DD/MM/YYYY',
  'YYYY/MM/DD',
  'YYYY-MM-DD',
  'DD-MM-YYYY',
  'DD MMM YYYY',
  'MMM DD, YYYY',
  'DD/MMM/YYYY',
] as const
export const timeFormats = ['12h', '24h'] as const
export const numberFormats = ['9,999,999.99', '9.999.999,99', '9 999 999,99', '9’999’999.99', '9999999.99'] as const
export const currencyFormats = ['A9', 'A 9', '9A', '9 A'] as const
export const unitFormats = ['9U', '9 U'] as const
export type DateFormat = (typeof dateFormats)[number] | ''
export type TimeFormat = (typeof timeFormats)[number] | ''
export type NumberFormat = (typeof numberFormats)[number] | ''
export type CurrencyFormat = (typeof currencyFormats)[number]
export type UnitFormat = (typeof unitFormats)[number]
export const dateFormat = ref<DateFormat>('')
export const timeFormat = ref<TimeFormat>('')
export const numberFormat = ref<NumberFormat>('')
export const currencyFormat = ref<CurrencyFormat | ''>('')
export const unitFormat = ref<UnitFormat | ''>('')

export const localDateFormat = new Intl.DateTimeFormat(undefined, {
  numberingSystem: 'latn',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
  .formatToParts()
  .map(({ type, value }) => {
    return type === 'day' ? 'DD' : type === 'month' ? 'MM' : type === 'year' ? 'YYYY' : value.trim() ? value : ' '
  })
  .join('')
export const localTimeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12
  ? '12h'
  : '24h'
export const localNumberFormat = new Intl.NumberFormat(undefined, {
  numberingSystem: 'latn',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
  .formatToParts(9999999.99)
  .map(({ type, value }) => (type === 'group' && !value.trim() ? ' ' : value))
  .join('')
export const localUnitFormat: UnitFormat = new Intl.NumberFormat(undefined, {
  style: 'unit',
  unit: 'kilobyte',
  unitDisplay: 'narrow',
})
  .formatToParts(9)
  .some(({ type }) => type === 'literal')
  ? '9 U'
  : '9U'

const currencyPatterns = new Map<Currency, CurrencyFormat>()
export const getLocalCurrencyFormat = (currency: Currency): CurrencyFormat => {
  let pattern = currencyPatterns.get(currency)
  if (!pattern) {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      numberingSystem: 'latn',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
      .formatToParts(9)
      .map(({ type }) => (type === 'currency' ? 'A' : type === 'integer' ? '9' : type === 'literal' ? ' ' : ''))
      .join('')
      .trim()
    pattern = currencyFormats.find((format) => format === parts) ?? (parts.startsWith('9') ? '9 A' : 'A 9')
    currencyPatterns.set(currency, pattern)
  }
  return pattern
}
export const localCurrencyFormat = computed(() => getLocalCurrencyFormat(activeCurrency.value))

const cachedNumberFormats = new Map<string, Intl.NumberFormat>()
export const getNumberFormat = (maximumFractionDigits = 0, minimumFractionDigits = 0, format = numberFormat.value) => {
  const key = `${format}_${minimumFractionDigits}_${maximumFractionDigits}`
  let formatter = cachedNumberFormats.get(key)
  if (!formatter) {
    const locales = {
      '9,999,999.99': 'en-GB',
      '9.999.999,99': 'de-DE',
      '9 999 999,99': 'fr-FR',
      '9’999’999.99': 'de-CH',
      '9999999.99': 'en-GB',
    }
    formatter = new Intl.NumberFormat(format ? locales[format] : undefined, {
      numberingSystem: 'latn',
      useGrouping: format !== '9999999.99',
      minimumFractionDigits,
      maximumFractionDigits,
    })
    cachedNumberFormats.set(key, formatter)
  }
  return formatter
}

export const initializeFormats = () => {
  const savedTimeZone = readPreference('timezone')
  timeZone.value = timeZones.find((zone) => zone === savedTimeZone)
  const preferences: { key: string; value: Ref<string>; options: readonly string[] }[] = [
    { key: 'format.date', value: dateFormat, options: dateFormats },
    { key: 'format.time', value: timeFormat, options: timeFormats },
    { key: 'format.number', value: numberFormat, options: numberFormats },
    { key: 'format.currency', value: currencyFormat, options: currencyFormats },
    { key: 'format.unit', value: unitFormat, options: unitFormats },
  ]
  for (const { key, value, options } of preferences) {
    const saved = readPreference(key)
    value.value = timeZone.value ? (options.find((option) => option === saved) ?? '') : ''
  }

  const stops = preferences.map(({ key, value }) =>
    watch(value, (format) => writePreference(key, format || null), { flush: 'sync' })
  )
  stops.push(
    watch(
      timeZone,
      (zone) => {
        writePreference('timezone', zone ?? null)
        if (zone === undefined) {
          for (const { key, value } of preferences) {
            value.value = ''
            writePreference(key, null)
          }
        }
      },
      { flush: 'sync' }
    )
  )
  return () => stops.forEach((stop) => stop())
}
