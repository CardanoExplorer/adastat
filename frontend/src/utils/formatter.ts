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

const formatDecimalParts = (value: bigint, digits: number, prefix = '', suffix = '', minimumFractionDigits = 0) => {
  const amount = value < 0n ? -value : value
  const scale = 10n ** BigInt(digits)
  const integer = amount / scale
  const fraction = (amount % scale)
    .toString()
    .padStart(digits, '0')
    .replace(/0+$/, '')
    .padEnd(minimumFractionDigits, '0')
  const sign = value < 0n ? '-' : ''
  const beforeFraction = sign + prefix + formatNumber(integer) + (fraction ? decimalSeparator.value : '')
  return {
    beforeFraction,
    fraction,
    suffix,
    text: beforeFraction + fraction + suffix,
    decimal: sign + integer.toString() + (fraction ? '.' + fraction : ''),
  }
}

export const formatDecimal = (value: bigint, digits: number) => formatDecimalParts(value, digits).text

export const formatUnit = (amount: string | number, unit: string, format = unitFormat.value || localUnitFormat) => {
  return amount + (format === '9U' ? '' : '\u00a0') + unit
}

const tokenPattern = (symbol = '₳', format: CurrencyFormat = currencyFormat.value || localCurrencyFormat.value) =>
  format.replace(' ', '\u00a0').replace('A', symbol)

const currencyPattern = (currency?: Currency) => {
  if (currency) {
    const symbol = currencies.find(({ code }) => code.toLowerCase() === currency)!.sign
    return tokenPattern(symbol, currencyFormat.value || getLocalCurrencyFormat(currency))
  }
  return tokenPattern()
}

const applyTokenPattern = (amount: string | number, pattern: string) => {
  const value = String(amount)
  const negative = value.startsWith('-')
  return (negative ? '-' : '') + pattern.replace('9', negative ? value.slice(1) : value)
}

export const formatToken = (amount: string | number, symbol?: string, format?: CurrencyFormat) =>
  applyTokenPattern(amount, tokenPattern(symbol, format))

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

const formatCompactNumber = (numerator: bigint, denominator: bigint) => {
  const magnitude = numerator < 0n ? -numerator : numerator
  // Promote to the next unit when rounding would display 1000 of the smaller unit.
  const unit = shortUnits.find(([, divisor]) => magnitude * 1_000_000n >= denominator * divisor * 999_995n)
  const scale = denominator * (unit?.[1] ?? 1n)
  const hundredths = (magnitude * 100n + scale / 2n) / scale
  const amount = formatDecimal(numerator < 0n ? -hundredths : hundredths, 2)
  return unit ? formatUnit(amount, t(`abbr.number.${unit[0]}`)) : amount
}

export const formatAmountParts = (value: string | bigint | null, fractionDigits = 6, currency?: Currency) => {
  if (value === null) {
    return { beforeFraction: '–', fraction: '', suffix: '', text: '–', decimal: undefined }
  }
  const [prefix, suffix] = currencyPattern(currency).split('9')
  return formatDecimalParts(BigInt(value), fractionDigits, prefix, suffix)
}

export const formatShortAmount = (value: string | bigint | null, fractionDigits = 6, currency?: Currency) =>
  value === null
    ? '–'
    : applyTokenPattern(formatCompactNumber(BigInt(value), 10n ** BigInt(fractionDigits)), currencyPattern(currency))

export const formatAda = (value: string | null, short = false) =>
  short ? formatShortAmount(value) : formatAmountParts(value).text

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
const durationUnits = [
  ['year', 11.5 * month, 365 * day],
  ['month', 30 * day, month],
  ['day', 23.5 * hour, day],
  ['hour', 59.5 * minute, hour],
  ['minute', minute, minute],
] as const

export const formatDuration = (seconds: number, short = false) => {
  for (const [unit, threshold, duration] of durationUnits) {
    if (seconds >= threshold) {
      return t(short ? `n.${unit}.short` : `n.${unit}`, Math.round(seconds / duration))
    }
  }
  return t(short ? 'n.second.short' : 'n.second', Math.max(1, Math.round(seconds)))
}

export const formatTimeAgo = (seconds: number) => formatDuration(seconds, true)

export const formatCurrency = (amount: string, currency: Currency) =>
  applyTokenPattern(amount, currencyPattern(currency))

const priceFractionDigits = (amount: number | bigint) =>
  amount < 1 ? 4 : amount < 10 ? 3 : amount < 100 ? 2 : amount < 1000 ? 1 : 0

export const formatPrice = (price: number) => {
  const digits = priceFractionDigits(price)
  return formatNumber(price, digits, digits)
}

export const formatFiatTooltipParts = (value: string | bigint, fractionDigits: number, currency: Currency) => {
  const raw = BigInt(value)
  const amount = raw < 0n ? -raw : raw
  const scale = 10n ** BigInt(fractionDigits)
  const digits = priceFractionDigits(amount / scale)
  const rounded = (amount * 10n ** BigInt(digits) + scale / 2n) / scale
  const [prefix, suffix] = currencyPattern(currency).split('9')
  return formatDecimalParts(raw < 0n ? -rounded : rounded, digits, prefix, suffix, digits)
}

export const getMarketCap = (supply: `${number}`, rate: number) => {
  // Keep lovelace and the rate's decimal representation exact until display rounding.
  const [coefficient = '0', exponent = '0'] = rate.toString().split('e')
  const fractionLength = coefficient.split('.')[1]?.length ?? 0
  const fractionDigits = 6 + fractionLength - Number(exponent)
  const value = BigInt(supply) * BigInt(coefficient.replace('.', ''))
  return fractionDigits >= 0
    ? { value, fractionDigits }
    : { value: value * 10n ** BigInt(-fractionDigits), fractionDigits: 0 }
}

export const formatMarketCap = (supply: `${number}`, rate: number) => {
  const { value, fractionDigits } = getMarketCap(supply, rate)
  return formatCompactNumber(value, 10n ** BigInt(fractionDigits))
}
