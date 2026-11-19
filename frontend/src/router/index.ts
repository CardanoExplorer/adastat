import { type Component, defineComponent, h } from 'vue'
import { type RouteMeta, START_LOCATION, createRouter } from 'vue-router'
import { onRouteRendered } from 'vue-router/experimental'

import locales from '@/i18n/locales'
import { accountTabs, prepareAccount } from '@/utils/accounts'
import { prepareBlocks } from '@/utils/blocks'
import { epochTabs, prepareEpoch, prepareEpochs } from '@/utils/epochs'
import { govActionTabs, prepareGovAction, prepareGovActions } from '@/utils/gov-actions'

import PageLoadError from '@/components/PageLoadError.vue'

import { createNavigationHistory } from './history'
import {
  changeLanguage,
  completeNavigation,
  displayedPageState,
  displayedPageStateId,
  loadError,
  normalizePage,
  prepareNavigation,
} from './navigation'

const languagePrefix = `/:lang(${locales.map(({ code }) => code).join('|')})?`

// Vue Router receives an eager wrapper; the module is loaded after the URL is committed.
const lazyPage = (
  view: string,
  { menuSection, prepareData, tabs }: Pick<RouteMeta, 'menuSection' | 'prepareData' | 'tabs'> = {}
) => {
  let page: Component | undefined

  return {
    component: defineComponent({
      name: 'RoutePage',
      setup() {
        // Unmounting the previous wrapper must only remove its own callback.
        onRouteRendered((to) => completeNavigation(to))
        return () =>
          loadError.value
            ? h(PageLoadError, { error: loadError.value, onChangeLanguage: changeLanguage })
            : page
              ? h(page, {
                  key: displayedPageStateId.value,
                  ...(prepareData ? { state: displayedPageState.value } : {}),
                })
              : null
      },
    }),
    meta: {
      menuSection,
      tabs,
      prepareData,
      async preparePage() {
        page = (await import(`@/views/${view}.vue`)).default
      },
    },
  }
}

if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

const history = createNavigationHistory(
  import.meta.env.BASE_URL,
  (to, pageStateId) => normalizePage(to, pageStateId).fullPath
)
const router = createRouter({
  history,
  routes: [
    {
      path: languagePrefix,
      children: [
        {
          path: '',
          name: 'dashboard',
          ...lazyPage('HomePage'),
        },
        {
          path: 'about',
          name: 'about',
          ...lazyPage('AboutUs'),
        },
        {
          path: 'blocks',
          name: 'blocks',
          ...lazyPage('BlockList', {
            prepareData: prepareBlocks,
          }),
        },
        {
          path: 'blocks/:id([1-9]\\d*|0|[a-fA-F0-9]{64}|genesis)',
          name: 'block',
          ...lazyPage('BlockItem', {
            menuSection: 'blocks',
          }),
        },
        {
          path: 'accounts',
          name: 'accounts',
          ...lazyPage('AccountList'),
        },
        {
          path: 'accounts/:id(stake[a-z0-9]{54}|stake_test[a-z0-9]{54}|[ef][01][a-fA-F0-9]{56}|[a-fA-F0-9]{56})',
          name: 'account',
          ...lazyPage('AccountItem', {
            menuSection: 'accounts',
            prepareData: prepareAccount,
            tabs: accountTabs,
          }),
        },
        {
          path: 'addresses',
          name: 'addresses',
          ...lazyPage('AddressList', {
            menuSection: 'accounts',
          }),
        },
        {
          path: 'addresses/:id(\\$?\\w+)',
          name: 'address',
          ...lazyPage('AddressItem', {
            menuSection: 'accounts',
          }),
        },
        {
          path: 'epochs',
          name: 'epochs',
          ...lazyPage('EpochList', {
            prepareData: prepareEpochs,
          }),
        },
        {
          path: 'epochs/:id(0|[1-9]\\d*)',
          name: 'epoch',
          ...lazyPage('EpochItem', {
            menuSection: 'epochs',
            prepareData: prepareEpoch,
            tabs: epochTabs,
          }),
        },
        {
          path: 'governances',
          name: 'gov_actions',
          ...lazyPage('GovActionList', {
            prepareData: prepareGovActions,
          }),
        },
        {
          path: 'governances/:id(gov_action[a-z0-9]{60}|[a-fA-F0-9]{66})',
          name: 'gov_action',
          ...lazyPage('GovActionItem', {
            menuSection: 'gov_actions',
            prepareData: prepareGovAction,
            tabs: govActionTabs,
          }),
        },
        {
          path: 'pools',
          name: 'pools',
          ...lazyPage('PoolList'),
        },
        {
          path: 'pools/:id(pool[a-z0-9]{52}|[a-fA-F0-9]{56})',
          name: 'pool',
          ...lazyPage('PoolItem', {
            menuSection: 'pools',
          }),
        },
        {
          path: 'polls',
          name: 'polls',
          ...lazyPage('PollList'),
        },
        {
          path: 'polls/:id([a-fA-F0-9]{64})',
          name: 'poll',
          ...lazyPage('PollItem'),
        },
        {
          path: 'dreps',
          name: 'dreps',
          ...lazyPage('DRepList'),
        },
        {
          path: 'dreps/:id(drep[a-z0-9]{52}|drep[a-z0-9]{54}|drep_always_abstain|drep_always_no_confidence|2[23][a-fA-F0-9]{56})',
          name: 'drep',
          ...lazyPage('DRepItem', {
            menuSection: 'dreps',
          }),
        },
        {
          path: 'transactions',
          name: 'transactions',
          ...lazyPage('TransactionList'),
        },
        {
          path: 'transactions/:id([a-fA-F0-9]{64})',
          name: 'transaction',
          ...lazyPage('TransactionItem', {
            menuSection: 'transactions',
          }),
        },
        {
          path: 'tokens',
          name: 'tokens',
          ...lazyPage('TokenList'),
        },
        {
          path: 'tokens/:id(asset[a-z0-9]{39}|[a-fA-F0-9]{56,120})',
          name: 'token',
          ...lazyPage('TokenItem', {
            menuSection: 'tokens',
          }),
        },
        {
          path: 'policies',
          name: 'policies',
          ...lazyPage('PolicyList', {
            menuSection: 'tokens',
          }),
        },
        {
          path: 'policies/:id([a-fA-F0-9]{56})',
          name: 'policy',
          ...lazyPage('PolicyItem', {
            menuSection: 'tokens',
          }),
        },
        {
          path: 'watchlist',
          name: 'watchlist',
          ...lazyPage('WatchList'),
        },
        {
          path: ':pathMatch(.*)*',
          ...lazyPage('NotFound'),
        },
      ],
    },
  ],
})

router.beforeEach((to, from) => {
  const destination = normalizePage(to.fullPath, from === START_LOCATION ? history.state.pageStateId : undefined)
  if (destination.fullPath !== to.fullPath) {
    return {
      path: destination.path,
      query: destination.query,
      hash: destination.hash,
    }
  }
})

router.afterEach((to, _from, failure) => {
  if (!failure) {
    void prepareNavigation(to, history, history.consumeNavigation())
  }
})

export default router
