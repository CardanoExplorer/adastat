import { computed, ref, shallowRef } from 'vue'

import locales from './locales'
import type dictionary from './locales/en'

type MessageKeys<T, Value> = {
  [K in Exclude<keyof T, '_'> & (string | number)]: T[K] extends Value
    ? `${K}`
    : T[K] extends readonly unknown[]
      ? never
      : T[K] extends object
        ? (T[K] extends { _: Value } ? `${K}` : never) | `${K}.${MessageKeys<T[K], Value>}`
        : never
}[Exclude<keyof T, '_'> & (string | number)]

export type I18nKey = MessageKeys<typeof dictionary, string>
type PluralKey = MessageKeys<typeof dictionary, readonly string[]>
type Dictionary = { [key: string]: string | string[] | Dictionary }
type PreparedLanguage = {
  locale: Locale
  messages: Record<string, string | string[]>
  getPluralSuffix: (num: number) => number
}
type Placeholders = Record<string, string | number>
export type Locale = (typeof locales)[number]

export const activeLocale = shallowRef<Locale>(locales[0])
export const hasExplicitLanguage = ref(false)

const language = shallowRef<PreparedLanguage>()
// Keep formatting and locale labels aligned with the displayed dictionary during preparation.
export const displayedLocale = computed(() => language.value?.locale ?? locales[0])
const dictionaries = new Map<Locale['code'], Promise<PreparedLanguage>>()
const numberFormat = new Intl.NumberFormat(undefined, { numberingSystem: 'latn' })

export const initializeLanguage = (urlLanguage: unknown) => {
  let savedLanguage: string | null = null
  try {
    savedLanguage = localStorage.getItem('lang')
  } catch {
    // Storage can be unavailable; URL and default selection still work.
  }

  const savedLocale = locales.find(({ code }) => code === savedLanguage)
  activeLocale.value = savedLocale ?? locales.find(({ code }) => code === urlLanguage) ?? locales[0]
  hasExplicitLanguage.value = savedLocale !== undefined
}

export const selectLanguage = (locale: Locale) => {
  activeLocale.value = locale
  hasExplicitLanguage.value = true
  try {
    localStorage.setItem('lang', locale.code)
  } catch {
    // A failed preference write must not revert this tab's choice.
  }
}

const flattenMessages = (
  values: Dictionary,
  prefix = '',
  result: PreparedLanguage['messages'] = Object.create(null)
) => {
  for (const [key, value] of Object.entries(values)) {
    const path = prefix ? (key === '_' ? prefix : `${prefix}.${key}`) : key
    if (typeof value === 'string' || Array.isArray(value)) {
      result[path] = value
    } else {
      flattenMessages(value, path, result)
    }
  }

  return result
}

export const prepareLanguage = async (locale: Locale) => {
  try {
    let pending = dictionaries.get(locale.code)
    if (!pending) {
      pending = import(`./locales/${locale.code}.ts`).then(({ default: dictionary, getPluralSuffix }) => ({
        locale,
        messages: flattenMessages(dictionary),
        getPluralSuffix,
      }))
      dictionaries.set(locale.code, pending)
    }

    return await pending
  } catch (error) {
    dictionaries.delete(locale.code)
    throw error
  }
}

export const applyLanguage = (prepared: PreparedLanguage) => {
  language.value = prepared
  document.documentElement.lang = prepared.locale.code
}

export function t(key: I18nKey, placeholders?: Placeholders): string
export function t(key: PluralKey, count: number | (Placeholders & { n: number })): string
export function t(key: I18nKey | PluralKey, countOrPlaceholders?: number | Placeholders): string {
  const placeholders = typeof countOrPlaceholders === 'number' ? { n: countOrPlaceholders } : countOrPlaceholders
  const message = language.value?.messages[key]
  const value = Array.isArray(message)
    ? message[language.value!.getPluralSuffix(Number(placeholders?.n ?? 0))]
    : message

  return (value ?? key).replace(/\{([^{}]+)\}/g, (match, name: string) => {
    const replacement = placeholders?.[name]
    return typeof replacement === 'number' ? numberFormat.format(replacement) : (replacement ?? match)
  })
}
