import { computed } from 'vue'

import { type I18nKey, t } from '@/i18n'
import currencies from '@/i18n/currencies'
import type { Currency } from '@/i18n/currency'
import {
  type CurrencyFormat,
  type DateFormat,
  type TimeFormat,
  currencyFormat,
  dateFormat,
  getLocalCurrencyFormat,
  getNumberFormat,
  localCurrencyFormat,
  localUnitFormat,
  numberFormat,
  timeFormat,
  timeZone,
  unitFormat,
} from '@/i18n/formats'

const decimalSeparator = computed(
  () =>
    getNumberFormat(1)
      .formatToParts(1.1)
      .find(({ type }) => type === 'decimal')!.value
)
const shortUnits = [
  ['trillion', 1_000_000_000_000n],
  ['billion', 1_000_000_000n],
  ['million', 1_000_000n],
  ['thousand', 1_000n],
] as const

export const formatNumber = (
  value: number | bigint | null,
  maximumFractionDigits = 0,
  minimumFractionDigits = 0,
  format = numberFormat.value
) => {
  return value === null ? '–' : getNumberFormat(maximumFractionDigits, minimumFractionDigits, format).format(value)
}

export const formatDecimal = (value: bigint, digits: number) => {
  const amount = value < 0n ? -value : value
  const scale = 10n ** BigInt(digits)
  const fraction = (amount % scale).toString().padStart(digits, '0').replace(/0+$/, '')
  return (value < 0n ? '-' : '') + formatNumber(amount / scale) + (fraction ? decimalSeparator.value + fraction : '')
}

export const formatUnit = (amount: string | number, unit: string, format = unitFormat.value || localUnitFormat) => {
  return amount + (format === '9U' ? '' : '\u00a0') + unit
}

export const formatToken = (
  amount: string | number,
  symbol = '₳',
  format: CurrencyFormat = currencyFormat.value || localCurrencyFormat.value
) => {
  const value = String(amount)
  const negative = value.startsWith('-')
  return (
    (negative ? '-' : '') +
    format
      .replace(' ', '\u00a0')
      .replace('A', symbol)
      .replace('9', negative ? value.slice(1) : value)
  )
}

export const formatBytes = (value: number | bigint) => {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const
  let index = 0
  if (typeof value === 'bigint') {
    let divisor = 1n
    while (value >= divisor * 1024n && index < units.length - 1) {
      divisor *= 1024n
      index++
    }
    const tenths = (value * 10n + divisor / 2n) / divisor
    return formatUnit(formatDecimal(tenths, 1), t(`abbr.data.${units[index]!}`))
  }
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return formatUnit(formatNumber(value, 1), t(`abbr.data.${units[index]!}`))
}

export const formatAda = (value: string | null) => {
  if (value === null) {
    return '–'
  }
  return formatToken(formatDecimal(BigInt(value), 6))
}

export const formatRatioPercent = (value: bigint, total: bigint, digits: number) => {
  const scale = 10n ** BigInt(digits)
  const scaled = total > 0n ? (value * 100n * scale + total / 2n) / total : 0n
  return formatUnit(formatDecimal(scaled, digits), '%')
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>()
const getDateTimeFormat = (mode: 'date' | 'time' | 'datetime' | 'parts', format = timeFormat.value) => {
  const key = `${mode}_${timeZone.value ?? ''}_${format}`
  let formatter = dateTimeFormats.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(mode === 'parts' ? 'en-GB' : undefined, {
      numberingSystem: 'latn',
      timeZone: timeZone.value,
      ...(mode === 'parts' ? { calendar: 'gregory' } : {}),
      ...(mode !== 'time' ? { day: '2-digit', month: '2-digit', year: 'numeric' } : {}),
      ...(mode === 'time' || mode === 'datetime'
        ? {
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hour12: format ? format === '12h' : undefined,
          }
        : {}),
    })
    dateTimeFormats.set(key, formatter)
  }
  return formatter
}

export const formatDate = (timestamp: number, format: DateFormat = dateFormat.value) => {
  if (format) {
    // Resolve each timestamp in its time zone, including the offset at that date.
    const parts = Object.fromEntries(
      getDateTimeFormat('parts')
        .formatToParts(timestamp * 1000)
        .map(({ type, value }) => [type, value])
    )
    const values = {
      YYYY: parts.year!,
      MM: parts.month!,
      DD: parts.day!,
      MMM: format.includes('MMM') ? t(`abbr.month.${Number(parts.month) - 1}` as I18nKey) : '',
    }
    return format.replace(/YYYY|MMM|MM|DD/g, (part) => values[part as keyof typeof values]).replaceAll(' ', '\u00a0')
  }
  return getDateTimeFormat('date').format(timestamp * 1000)
}

export const formatTime = (timestamp: number, format: TimeFormat = timeFormat.value) => {
  return getDateTimeFormat('time', format).format(timestamp * 1000)
}

export const formatDateTime = (timestamp: number) => {
  return dateFormat.value
    ? formatDate(timestamp) + (dateFormat.value.startsWith('Y') ? ' ' : ', ') + formatTime(timestamp)
    : getDateTimeFormat('datetime').format(timestamp * 1000)
}

const minute = 60,
  hour = 60 * minute,
  day = 24 * hour,
  month = 30.5 * day
const timeAgoUnits = [
  ['year', 11.5 * month, 365 * day],
  ['month', 30 * day, month],
  ['day', 23.5 * hour, day],
  ['hour', 59.5 * minute, hour],
  ['minute', minute, minute],
] as const

export const formatTimeAgo = (seconds: number) => {
  for (const [unit, threshold, duration] of timeAgoUnits) {
    if (seconds >= threshold) {
      return t(`n.${unit}.short`, Math.round(seconds / duration))
    }
  }
  return t('n.second.short', Math.max(1, Math.round(seconds)))
}

export const formatCurrency = (amount: string, currency: Currency) => {
  const symbol = currencies.find(({ code }) => code.toLowerCase() === currency)!.sign
  return formatToken(amount, symbol, currencyFormat.value || getLocalCurrencyFormat(currency))
}

export const formatPrice = (price: number) => {
  const digits = price < 1 ? 4 : price < 10 ? 3 : price < 100 ? 2 : price < 1000 ? 1 : 0
  return formatNumber(price, digits, digits)
}

export const formatMarketCap = (supply: `${number}`, rate: number) => {
  // Keep lovelace and the rate's decimal representation exact until display rounding.
  const [coefficient = '0', exponent = '0'] = rate.toString().split('e')
  const fractionLength = coefficient.split('.')[1]?.length ?? 0
  const scale = 6 + fractionLength - Number(exponent)
  let numerator = BigInt(supply) * BigInt(coefficient.replace('.', ''))
  let denominator = 1n
  if (scale >= 0) {
    denominator = 10n ** BigInt(scale)
  } else {
    numerator *= 10n ** BigInt(-scale)
  }

  // Match main's compact-unit thresholds, including promotion when rounding to 1000.
  const unit = shortUnits.find(([, divisor]) => numerator * 1_000_000n >= denominator * divisor * 999_995n)
  denominator *= unit?.[1] ?? 1n
  const hundredths = (numerator * 100n + denominator / 2n) / denominator
  const amount = formatDecimal(hundredths, 2)
  return unit ? formatUnit(amount, t(`abbr.number.${unit[0]}`)) : amount
}
