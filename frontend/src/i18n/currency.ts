import { ref } from 'vue'

import currencies from './currencies'

export type Currency = Lowercase<(typeof currencies)[number]['code']>

export const activeCurrency = ref<Currency>('usd')

const currencyCodes = currencies.map(({ code }) => code.toLowerCase() as Currency)

export const initializeCurrency = () => {
  let savedCurrency: string | null = null
  try {
    savedCurrency = localStorage.getItem('currency')
  } catch {
    // Storage can be unavailable; the default selection still works.
  }

  activeCurrency.value = currencyCodes.find((code) => code === savedCurrency) ?? 'usd'
}

export const selectCurrency = (code: string) => {
  const currency = currencyCodes.find((currency) => currency === code)
  if (currency) {
    activeCurrency.value = currency
    try {
      localStorage.setItem('currency', currency)
    } catch {
      // A failed preference write must not revert this tab's choice.
    }
  }
}
