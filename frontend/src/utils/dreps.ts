import { type I18nKey, t } from '@/i18n'

const isPredefinedDRep = (bech32: string) => bech32.slice(4, 5) === '_'

export const getDRepName = (bech32: string, name?: string | null) =>
  isPredefinedDRep(bech32) ? t(bech32.slice(5) as I18nKey) : name?.trim() || bech32

export const getDRepImage = (bech32: string) => (isPredefinedDRep(bech32) ? undefined : `/images/dreps/${bech32}.webp`)
