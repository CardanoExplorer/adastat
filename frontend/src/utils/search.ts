import { ref, shallowReactive, shallowRef } from 'vue'

import { activeCurrency } from '@/i18n/currency'
import type { AccountTokenRow } from '@/utils/accounts'
import { ApiError, requestApi } from '@/utils/api'
import { readPreference, writePreference } from '@/utils/settings'

export const searchRoutes = {
  epochs: 'epoch',
  blocks: 'block',
  transactions: 'transaction',
  accounts: 'account',
  addresses: 'address',
  tokens: 'token',
  policies: 'policy',
  pools: 'pool',
  dreps: 'drep',
  gov_actions: 'gov_action',
} as const
export type SearchCategory = keyof typeof searchRoutes
export const categoryLabel = (type: SearchCategory) => (type === 'policies' ? 'policy.token' : searchRoutes[type])

type Holder = { balance: string | null }
type SearchData = {
  epochs: { no: number }[]
  blocks: { no: number; epoch_no: number | null; hash: string }[]
  transactions: { hash: string }[]
  accounts: (Holder & { bech32: string; base16: string })[]
  addresses: (Holder & { address: string })[]
  tokens: Pick<
    AccountTokenRow,
    'fingerprint' | 'name' | 'asset_name' | 'asset_name_hex' | 'ticker' | 'image' | 'genuine'
  >[]
  policies: { hash: string }[]
  pools: { hash: string; bech32: string; name: string | null; ticker: string | null }[]
  dreps: { bech32: string; given_name?: string | null }[]
  gov_actions: { bech32: string; title: string | null }[]
}

export type SearchResult = {
  id: string | number
  title?: string
  identifier?: string
  detail?: string | null
  image?: string | null
  copy?: string
  balance?: string | null
  scam?: boolean
}
type SearchGroup = { type: SearchCategory; items: SearchResult[] }

const group = <Row>(
  type: SearchCategory,
  rows: Row[] | undefined,
  result: (row: Row) => SearchResult
): SearchGroup => ({
  type,
  items: (rows ?? []).map(result),
})

const resultGroups = (data: Partial<SearchData>) =>
  [
    group('epochs', data.epochs, ({ no }) => ({ id: no })),
    group('blocks', data.blocks, ({ no, epoch_no, hash }) => ({
      id: epoch_no === null ? 'genesis' : no,
      identifier: hash,
    })),
    group('transactions', data.transactions, ({ hash }) => ({ id: hash })),
    group('accounts', data.accounts, ({ bech32, base16, balance }) => ({
      id: bech32,
      detail: base16,
      balance,
      copy: bech32,
    })),
    group('addresses', data.addresses, ({ address, balance }) => ({ id: address, balance, copy: address })),
    group('tokens', data.tokens, (row) => ({
      id: row.fingerprint,
      title: row.name?.trim() || row.asset_name?.trim(),
      identifier: row.asset_name_hex,
      detail: row.ticker,
      image: row.image,
      copy: row.fingerprint,
      scam: row.genuine === false,
    })),
    group('policies', data.policies, ({ hash }) => ({ id: hash })),
    group('pools', data.pools, ({ hash, bech32, name, ticker }) => ({
      id: hash,
      title: name?.trim(),
      detail: ticker?.trim(),
      image: `/images/pools/${bech32}.webp`,
      copy: bech32,
    })),
    group('dreps', data.dreps, ({ bech32, given_name }) => ({
      id: bech32,
      title: given_name?.trim(),
      image: `/images/dreps/${bech32}.webp`,
      copy: bech32,
    })),
    group('gov_actions', data.gov_actions, ({ bech32, title }) => ({ id: bech32, title: title || undefined })),
  ]
    .filter(({ items }) => items.length)
    .sort((a, b) => a.items.length - b.items.length)

type SearchState = {
  position: number
  draft: string
  loading: boolean
  error?: number
  groups?: SearchGroup[]
  category?: SearchCategory
  expanded: SearchCategory[]
  scrollTop: number
  tabsScrollLeft: number
}

export const latestSearch = shallowRef<SearchState>()

let debounce: number | undefined
let request: AbortController | undefined

const cancelRequest = () => {
  clearTimeout(debounce)
  request?.abort()
  request = undefined
}

export const stopSearch = () => {
  cancelRequest()
  latestSearch.value = undefined
}

export const discardForwardSearch = (position: number) => {
  // A push after Back can reuse the old owner's history position.
  if (latestSearch.value && latestSearch.value.position >= position) {
    stopSearch()
  }
}

export const removeLineBreaks = (text: string) => text.replace(/[\r\n\v\f\u0085\u2028\u2029]/g, '')

const normalizeQuery = (text: string) => removeLineBreaks(text).trim()

export const search = (position: number, draft: string) => {
  const query = normalizeQuery(draft)
  const current = latestSearch.value?.position === position ? latestSearch.value : undefined
  if (current && normalizeQuery(current.draft) === query) {
    current.draft = draft
    return false
  }

  const canSearch = query.length >= 3
  if (!canSearch && !current) {
    return false
  }

  cancelRequest()
  const state = shallowReactive<SearchState>({
    position,
    draft,
    loading: canSearch,
    expanded: [],
    scrollTop: 0,
    tabsScrollLeft: 0,
  })
  latestSearch.value = state
  if (canSearch) {
    const controller = new AbortController()
    request = controller
    debounce = window.setTimeout(async () => {
      try {
        const { data } = await requestApi('search', { query }, activeCurrency.value, controller.signal)
        if (latestSearch.value === state) {
          state.groups = resultGroups(data as Partial<SearchData>)
        }
      } catch (error) {
        if (latestSearch.value === state && !controller.signal.aborted) {
          state.error = error instanceof ApiError ? error.code : 500
          removeSearchActivity({ text: query })
        }
      } finally {
        if (latestSearch.value === state) {
          state.loading = false
          request = undefined
        }
      }
    }, 500)
  }
  return true
}

export type SearchActivity = { text: string; name?: string; id?: string | number }
const activityKey = 'search_activity'
const itemRoutes: ReadonlySet<string> = new Set([...Object.values(searchRoutes), 'poll'])
const sameActivity = (a: SearchActivity, b: SearchActivity) =>
  a.name === b.name && (a.name ? String(a.id) === String(b.id) : a.text === b.text)

const normalizeActivity = (saved: unknown): SearchActivity[] => {
  if (!Array.isArray(saved)) {
    return []
  }

  const items: SearchActivity[] = []
  for (const item of saved) {
    if (typeof item?.text !== 'string' || !item.text) {
      continue
    }

    const { name, id } = item
    const isLink = itemRoutes.has(name) && ((typeof id === 'string' && id.length > 0) || Number.isFinite(id))
    const text = isLink ? item.text : normalizeQuery(item.text)
    if (!isLink && (text.length < 3 || text.length > 200)) {
      continue
    }

    const entry: SearchActivity = isLink ? { text, name, id } : { text }
    if (!items.some((other) => sameActivity(other, entry))) {
      items.push(entry)
      if (items.length === 5) {
        break
      }
    }
  }
  return items
}

const serializeActivity = (items: SearchActivity[]) => (items.length ? JSON.stringify(items) : null)

const readActivity = (): SearchActivity[] => {
  const stored = readPreference(activityKey)
  try {
    const items = normalizeActivity(JSON.parse(stored ?? '[]'))
    const value = serializeActivity(items)
    if (value !== stored) {
      writePreference(activityKey, value)
    }
    return items
  } catch {
    // Old malformed activity does not prevent searching.
    return []
  }
}

export const searchActivity = ref(readActivity())

const saveActivity = (items: SearchActivity[]) => {
  const value = serializeActivity(items)
  if (value !== serializeActivity(searchActivity.value)) {
    searchActivity.value = items
    writePreference(activityKey, value)
  }
}

export const rememberSearch = (text: string) => {
  saveActivity(normalizeActivity([{ text }, ...searchActivity.value]))
}

export const removeSearchActivity = (item?: SearchActivity) => {
  saveActivity(item ? searchActivity.value.filter((entry) => !sameActivity(entry, item)) : [])
}
