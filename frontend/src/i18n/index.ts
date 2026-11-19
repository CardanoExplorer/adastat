import dictionary from './locales/en'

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

const messages = flattenMessages(dictionary)

export function t(key: I18nKey): string {
  return messages[key] ?? key
}
