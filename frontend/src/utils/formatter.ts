import { displayedLocale, t } from '@/i18n'
import currencies from '@/i18n/currencies'
import type { Currency } from '@/i18n/currency'

const numberFormats = new Map<number, Intl.NumberFormat>()
const integerFormat = new Intl.NumberFormat(undefined, { numberingSystem: 'latn', maximumFractionDigits: 0 })
const decimalSeparator = new Intl.NumberFormat(undefined, { numberingSystem: 'latn' })
  .formatToParts(1.1)
  .find(({ type }) => type === 'decimal')!.value
const percentPattern = new Intl.NumberFormat(undefined, { style: 'percent', numberingSystem: 'latn' })
  .formatToParts(1)
  .map(({ type, value }) => (type === 'integer' ? '#' : value))
  .join('')
const unitSeparator = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'kilobyte', unitDisplay: 'narrow' })
  .formatToParts(9)
  .some(({ type }) => type === 'literal')
  ? '\u00a0'
  : ''
const currencyPatterns = new Map<Currency, string>()
const byteFormat = new Intl.NumberFormat(undefined, { numberingSystem: 'latn', maximumFractionDigits: 1 })
const shortUnits = [
  ['trillion', 1_000_000_000_000n],
  ['billion', 1_000_000_000n],
  ['million', 1_000_000n],
  ['thousand', 1_000n],
] as const

export const formatNumber = (value: number | bigint | null) => {
  return value === null ? '–' : integerFormat.format(value)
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
    const fraction = tenths % 10n
    return (
      integerFormat.format(tenths / 10n) +
      (fraction ? decimalSeparator + fraction : '') +
      unitSeparator +
      t(`abbr.data.${units[index]!}`)
    )
  }
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return byteFormat.format(value) + unitSeparator + t(`abbr.data.${units[index]!}`)
}

export const formatAda = (value: string | null) => {
  if (value === null) {
    return '–'
  }
  const lovelace = BigInt(value)
  const fraction = (lovelace % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '')
  return integerFormat.format(lovelace / 1_000_000n) + (fraction ? decimalSeparator + fraction : '') + '\u00a0₳'
}

export const formatRatioPercent = (value: bigint, total: bigint, digits: number) => {
  const scale = 10n ** BigInt(digits)
  const scaled = total > 0n ? (value * 100n * scale + total / 2n) / total : 0n
  const fraction = (scaled % scale).toString().padStart(digits, '0').replace(/0+$/, '')
  const amount = integerFormat.format(scaled / scale) + (fraction ? decimalSeparator + fraction : '')
  return percentPattern.replace('#', amount)
}

export const formatDateTime = (timestamp: number, locale = displayedLocale.value.code) => {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(timestamp * 1000)
}

export const formatCurrency = (amount: string, currency: Currency) => {
  let pattern = currencyPatterns.get(currency)
  if (!pattern) {
    pattern = new Intl.NumberFormat(undefined, {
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
    if (!['A9', 'A 9', '9A', '9 A'].includes(pattern)) {
      pattern = pattern.startsWith('9') ? '9 A' : 'A 9'
    }
    currencyPatterns.set(currency, pattern)
  }

  const symbol = currencies.find(({ code }) => code.toLowerCase() === currency)!.sign
  return pattern.replace(' ', '\u00a0').replace('A', symbol).replace('9', amount)
}

export const formatPrice = (price: number) => {
  const digits = price < 1 ? 4 : price < 10 ? 3 : price < 100 ? 2 : price < 1000 ? 1 : 0
  let formatter = numberFormats.get(digits)
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, {
      numberingSystem: 'latn',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    numberFormats.set(digits, formatter)
  }
  return formatter.format(price)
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
  const fraction = (hundredths % 100n).toString().padStart(2, '0').replace(/0+$/, '')
  const amount = integerFormat.format(hundredths / 100n) + (fraction ? decimalSeparator + fraction : '')
  return amount + (unit ? unitSeparator + t(`abbr.number.${unit[0]}`) : '')
}
