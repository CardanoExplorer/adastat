import { ref, shallowRef } from 'vue'

import locales from './locales'
import type dictionary from './locales/en'

type TextKeys<T> = {
  [K in Exclude<keyof T, '_'> & (string | number)]: T[K] extends string
    ? `${K}`
    : T[K] extends readonly unknown[]
      ? never
      : T[K] extends object
        ? (T[K] extends { _: string } ? `${K}` : never) | `${K}.${TextKeys<T[K]>}`
        : never
}[Exclude<keyof T, '_'> & (string | number)]

export type I18nKey = TextKeys<typeof dictionary>
type Dictionary = { [key: string]: string | string[] | Dictionary }
type Locale = (typeof locales)[number]

export const activeLocale = shallowRef<Locale>(locales[0])
export const failedLocale = shallowRef<Locale>()
export const isLoadingLocale = ref(false)

const messages = shallowRef<Record<string, string>>(Object.create(null))
const dictionaries = new Map<Locale['code'], Promise<Record<string, string>>>()

export function initializeLanguage(urlLanguage: unknown) {
  let savedLanguage: string | null = null
  try {
    savedLanguage = localStorage.getItem('lang')
  } catch {
    // Storage can be unavailable; URL and default selection still work.
  }

  activeLocale.value =
    locales.find(({ code }) => code === savedLanguage) ?? locales.find(({ code }) => code === urlLanguage) ?? locales[0]
}

export function selectLanguage(locale: Locale) {
  activeLocale.value = locale
  try {
    localStorage.setItem('lang', locale.code)
  } catch {
    // A failed preference write must not revert this tab's choice.
  }
}

function flattenMessages(values: Dictionary, prefix = '', result: Record<string, string> = Object.create(null)) {
  for (const [key, value] of Object.entries(values)) {
    const path = prefix ? (key === '_' ? prefix : `${prefix}.${key}`) : key
    if (typeof value === 'string') {
      result[path] = value
    } else if (!Array.isArray(value)) {
      flattenMessages(value, path, result)
    }
  }

  return result
}

export async function prepareLanguage() {
  const locale = activeLocale.value
  isLoadingLocale.value = true

  try {
    let pending = dictionaries.get(locale.code)
    if (!pending) {
      pending = import(`./locales/${locale.code}.ts`).then(({ default: dictionary }) => flattenMessages(dictionary))
      dictionaries.set(locale.code, pending)
    }

    const prepared = await pending
    if (activeLocale.value === locale) {
      messages.value = prepared
      failedLocale.value = undefined
      document.documentElement.lang = locale.code
    }
  } catch (error) {
    dictionaries.delete(locale.code)
    if (activeLocale.value === locale) {
      failedLocale.value = locale
      document.documentElement.lang = locale.code
      console.error(error)
    }
  } finally {
    if (activeLocale.value === locale) {
      isLoadingLocale.value = false
    }
  }
}

export function t(key: I18nKey): string {
  return messages.value[key] ?? key
}
