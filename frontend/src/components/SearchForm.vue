<template>
  <section
    id="search-panel"
    ref="panel"
    role="dialog"
    aria-modal="true"
    :aria-label="t('search')"
    tabindex="-1"
    :inert="isPreparing"
    class="fixed inset-0 z-80 mx-auto flex scrollbar-thin flex-col overflow-hidden overscroll-none bg-sky-50/90 text-sm shadow-blur-xs shadow-slate-400 backdrop-blur-xs sm:bottom-auto sm:max-h-4/5 sm:w-300 sm:max-w-[80vw] sm:overflow-visible sm:rounded-b-3xl sm:backdrop-brightness-200 dark:bg-gray-900/90 dark:shadow-sky-800">
    <div class="flex min-h-0 flex-1 flex-col">
      <div
        class="relative z-2 shrink-0 bg-sky-50 pt-6 pb-4 shadow-blur shadow-sky-50 sm:mx-auto sm:w-4/5 sm:pt-10 sm:pb-0 dark:bg-gray-900 dark:shadow-gray-900">
        <div
          aria-hidden="true"
          class="absolute inset-x-0 top-0 h-11 bg-linear-to-b from-fuchsia-100/80 to-sky-50 sm:hidden dark:from-sky-950/80 dark:to-gray-900" />
        <div class="relative mb-6 flex h-10 items-center sm:hidden">
          <span class="mx-auto text-lg">{{ t('search') }}</span>
          <button
            type="button"
            :aria-label="t('close')"
            class="absolute left-6 size-10 rotate-180 rounded-md bg-sky-100 p-3 text-slate-700 dark:bg-gray-800/50 dark:text-gray-300"
            @click="closeModal">
            <ChevronIcon aria-hidden="true" />
          </button>
        </div>
        <div
          role="search"
          class="mx-2 flex items-center rounded-xl bg-white/70 focus-within:bg-white sm:mx-0 dark:bg-gray-800/30 dark:focus-within:bg-gray-800/60">
          <SearchIcon
            aria-hidden="true"
            class="m-1 size-10 shrink-0 p-3 text-slate-700 dark:text-gray-300"
            stroke-width="1.5" />
          <textarea
            ref="searchInput"
            rows="1"
            :aria-label="t('search')"
            aria-autocomplete="none"
            aria-controls="search-results"
            :value="query"
            :placeholder="`${t('search.placeholder')}…`"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            data-lpignore="true"
            data-gramm="false"
            class="min-w-0 flex-1 resize-none overflow-hidden leading-7 whitespace-nowrap selection:bg-fuchsia-50 placeholder:text-slate-400 placeholder:italic focus:outline-hidden dark:selection:bg-sky-950 dark:placeholder:text-gray-600"
            @input="onInput"
            @blur="rememberInput"
            @keydown.enter="finishInput" />
          <div class="flex size-10 shrink-0 items-center justify-center">
            <span v-if="state?.loading" role="status" class="flex size-3">
              <SpinnerIcon aria-hidden="true" class="size-full stroke-2 motion-safe:animate-spin" />
              <span class="sr-only">{{ displayedLocale.loading }}</span>
            </span>
            <button
              v-else-if="query"
              type="button"
              :aria-label="t('clear')"
              class="size-8 rounded-md p-2 text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-gray-100"
              @click="clearInput">
              <CloseIcon aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          ref="tabs"
          class="mt-8 flex items-center gap-2 overflow-x-auto px-3 text-s sm:mx-3 sm:px-0"
          @scroll.passive="saveTabsScroll">
          <template v-if="groups.length && !exactMatch">
            <button type="button" :aria-pressed="!state?.category" :class="categoryClass" @click="selectCategory()">
              {{ t('search.all_results') }}
            </button>
            <button
              v-for="group in groups"
              :key="group.type"
              type="button"
              :aria-pressed="state?.category === group.type"
              :class="categoryClass"
              @click="selectCategory(group.type)">
              {{ t(group.type) }} ({{ group.items.length > 99 ? '99+' : group.items.length }})
            </button>
          </template>
        </div>
      </div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 hidden h-20 bg-radial-[farthest-side_at_50%_100%] from-fuchsia-100 sm:block dark:from-sky-950" />
      <div
        ref="results"
        class="mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-6 sm:my-4 sm:-mr-6 sm:[scrollbar-color:var(--color-fuchsia-100)_transparent] sm:mask-[linear-gradient(to_bottom,transparent_0.5rem,black_1.5rem,black_calc(100%-1.5rem),transparent_calc(100%-0.5rem))] sm:pt-2 sm:pb-4 dark:sm:[scrollbar-color:var(--color-sky-900)_transparent]"
        @scroll.passive="saveScroll">
        <div class="mx-2 flex flex-1 flex-col sm:ml-[calc(min(60rem,64vw)/8)] sm:w-[min(60rem,64vw)]">
          <div id="search-results" class="flex flex-col" :aria-busy="state?.loading || false">
            <NetworkError v-if="state?.error" inline :code="state.error" class="mx-2" />
            <template v-else-if="state?.groups">
              <template v-if="!groups.length">
                <p role="status" class="mx-2 flex h-10 items-center font-medium">{{ t('search.not_found') }}</p>
                <div aria-hidden="true" class="h-px bg-linear-to-r via-slate-300 dark:via-gray-700" />
                <div class="mx-4 mt-12 flex text-s">
                  <BulbIcon aria-hidden="true" class="mt-1 mr-3 size-7 text-yellow-500 dark:text-yellow-600" />
                  <div>
                    <p class="mb-0.5 font-medium">{{ t('need_help') }}</p>
                    <p class="text-slate-600 dark:text-gray-400">{{ t('search.tip') }}</p>
                  </div>
                </div>
              </template>
              <div v-else-if="selectedGroup" class="mx-2 mt-8 text-s">
                <SearchResult
                  v-for="item in selectedGroup.items"
                  :key="item.id"
                  :type="selectedGroup.type"
                  :item="item" />
              </div>
              <template v-else>
                <template v-if="exactMatch">
                  <p role="status" class="mx-2 flex h-10 items-center font-medium">
                    <I18nT keypath="search.exact_match">
                      <template #item>
                        <span class="capitalize">{{ t(categoryLabel(exactMatch)) }}</span>
                      </template>
                    </I18nT>
                  </p>
                  <div aria-hidden="true" class="mb-4 h-px bg-linear-to-r via-slate-300 dark:via-gray-700" />
                </template>
                <template v-else>
                  <p role="status" class="mx-4 mt-4 flex h-10 items-center text-s text-slate-600 dark:text-gray-400">
                    <span>{{ t('search.best_matches') }} <span aria-hidden="true">🔥</span></span>
                  </p>
                  <div aria-hidden="true" class="-mb-4 h-px bg-linear-to-r via-slate-300 dark:via-gray-700" />
                </template>
                <div class="mx-2 mt-8 text-s">
                  <SearchResult
                    v-for="group in groups"
                    :key="group.type"
                    :type="group.type"
                    :item="group.items[0]!"
                    badge />
                </div>
                <template v-if="moreGroups.length">
                  <div class="mx-8 mt-8 mb-2 flex text-s">
                    <BulbIcon aria-hidden="true" class="mt-1 mr-3 size-7 text-yellow-500 dark:text-yellow-600" />
                    <div>
                      <p class="mb-0.5 font-medium">{{ t('search.need_more') }}</p>
                      <p class="text-slate-600 dark:text-gray-400">{{ t('search.need_more.tip') }}</p>
                    </div>
                  </div>
                  <div class="mx-2 mt-8 text-s">
                    <section v-for="group in moreGroups" :key="group.type" class="mb-12">
                      <h3 class="mx-2 mt-2 flex h-10 items-center text-slate-600 dark:text-gray-400">
                        {{ t(group.type) }}
                      </h3>
                      <div aria-hidden="true" class="mb-4 h-px bg-linear-to-r via-slate-300 dark:via-gray-700" />
                      <SearchResult
                        v-for="item in group.items.slice(
                          1,
                          isExpanded(group.type, group.items.length) ? undefined : showMoreFrom
                        )"
                        :key="item.id"
                        :type="group.type"
                        :item="item" />
                      <button
                        v-if="!isExpanded(group.type, group.items.length)"
                        type="button"
                        class="ml-13 text-xs font-light text-slate-600 underline decoration-dashed dark:text-gray-400"
                        @click="expand(group.type)">
                        {{ t('show.more') }}
                      </button>
                    </section>
                  </div>
                </template>
              </template>
            </template>
            <template v-else-if="!state?.loading">
              <div class="mx-2 flex h-10 items-center font-medium">
                <h2>{{ t('activity.recent') }}</h2>
                <button
                  v-if="searchActivity.length"
                  type="button"
                  :aria-label="t('clear')"
                  :title="t('clear')"
                  class="ml-auto size-10 p-3 opacity-70 hover:opacity-100"
                  @click="confirmRemove()">
                  <TrashIcon aria-hidden="true" stroke-width="1.5" />
                </button>
              </div>
              <div aria-hidden="true" class="mb-3 h-px bg-linear-to-r via-slate-300 dark:via-gray-700" />
              <template v-if="searchActivity.length">
                <div
                  v-for="item in searchActivity"
                  :key="JSON.stringify([item.text, item.name, item.id])"
                  class="mt-2 ml-2 flex items-center gap-1">
                  <button
                    type="button"
                    :aria-label="`${t('clear')} ${item.text}`"
                    class="size-7 shrink-0 rounded-md stroke-2 p-2 text-red-600 hover:p-1.5 dark:text-red-400"
                    @click="confirmRemove(item)">
                    <CloseIcon aria-hidden="true" />
                  </button>
                  <PageLink
                    v-if="item.name && item.id !== undefined"
                    :to="{ name: item.name, params: { id: item.id } }"
                    :title="item.text"
                    class="max-w-40 truncate rounded-md px-2 py-1 hover:bg-sky-100 dark:hover:bg-gray-800">
                    {{ item.text }}
                  </PageLink>
                  <button
                    v-else
                    type="button"
                    :title="item.text"
                    class="max-w-40 truncate rounded-md px-2 py-1 hover:bg-sky-100 dark:hover:bg-gray-800"
                    @click="selectActivity(item.text)">
                    {{ item.text }}
                  </button>
                </div>
              </template>
              <div v-else class="mx-4 text-s">
                <p class="text-slate-600 dark:text-gray-400">{{ t('search.no_activity') }}</p>
                <div class="mt-12 flex">
                  <BulbIcon aria-hidden="true" class="mt-1 mr-3 size-7 text-yellow-500 dark:text-yellow-600" />
                  <div>
                    <p class="mb-0.5 font-medium">{{ t('good_to_know') }}</p>
                    <p class="text-slate-600 dark:text-gray-400">{{ t('privacy_info') }}</p>
                  </div>
                </div>
              </div>
            </template>
          </div>
          <ModalFooter />
        </div>
      </div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 z-1 shadow-blur shadow-sky-50 sm:hidden dark:shadow-gray-900" />
    </div>
    <button
      type="button"
      :aria-label="t('close')"
      class="absolute top-3 -right-14 hidden size-10 rounded-md bg-fuchsia-50 py-3 text-slate-700 hover:bg-fuchsia-100 sm:block dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-sky-950"
      @click="closeModal">
      <CloseIcon aria-hidden="true" class="mx-auto size-4 rotate-180 stroke-2 pointer-fine:hidden" />
      <span aria-hidden="true" class="hidden text-center text-s leading-4 pointer-fine:block">Esc</span>
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, useTemplateRef, watchPostEffect } from 'vue'

import BulbIcon from '@/assets/icons/bulb.svg?component'
import ChevronIcon from '@/assets/icons/chevron.svg?component'
import CloseIcon from '@/assets/icons/close.svg?component'
import SearchIcon from '@/assets/icons/search.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'
import TrashIcon from '@/assets/icons/trash.svg?component'

import { displayedLocale, t } from '@/i18n'
import { displayedPageStateId, useNavigation } from '@/router/navigation'
import { useModals } from '@/utils/modals'
import {
  type SearchActivity,
  type SearchCategory,
  categoryLabel,
  latestSearch,
  rememberSearch,
  removeSearchActivity,
  search,
  searchActivity,
} from '@/utils/search'

import I18nT from '@/components/I18nT.vue'
import ModalFooter from '@/components/ModalFooter.vue'
import NetworkError from '@/components/NetworkError.vue'
import SearchResult from '@/components/SearchResult.vue'

const { position } = defineProps<{ position: number }>()
const { isPreparing } = useNavigation()
const { modal, closeModal } = useModals()
const state = computed(() => (latestSearch.value?.position === position ? latestSearch.value : undefined))
const draft = ref('')
const query = computed(() => state.value?.query ?? draft.value)
const groups = computed(() => state.value?.groups ?? [])
const moreGroups = computed(() => groups.value.filter(({ items }) => items.length > 1))
const selectedGroup = computed(() => groups.value.find(({ type }) => type === state.value?.category))
const exactMatch = computed(() =>
  groups.value.length === 1 && groups.value[0]!.items.length === 1 ? groups.value[0]!.type : undefined
)
const showMoreFrom = 4
const categoryClass =
  'shrink-0 rounded-full border border-sky-100 px-3 py-1 whitespace-nowrap aria-pressed:bg-sky-100 dark:border-gray-800 dark:aria-pressed:bg-gray-800'
const panel = useTemplateRef('panel'),
  input = useTemplateRef('searchInput')
const results = useTemplateRef('results'),
  tabs = useTemplateRef('tabs')
let edited = false

const saveScroll = () => {
  if (state.value && results.value) {
    state.value.scrollTop = results.value.scrollTop
  }
}
const saveTabsScroll = () => {
  if (state.value && tabs.value) {
    state.value.tabsScrollLeft = tabs.value.scrollLeft
  }
}
const startQuery = (text: string) => {
  edited = true
  draft.value = text
  search(position, text)
  if (results.value) {
    results.value.scrollTop = 0
  }
}
const onInput = (event: Event) => {
  const text = (event.target as HTMLTextAreaElement).value.trim().replace(/[\r\n]/g, '')
  if (text !== query.value) {
    startQuery(text)
  }
}
const clearInput = () => {
  startQuery('')
  input.value?.focus({ preventScroll: true })
}
const finishInput = (event: KeyboardEvent) => {
  if (!event.isComposing) {
    event.preventDefault()
    panel.value?.focus({ preventScroll: true })
  }
}
const rememberInput = () => {
  if (edited && !state.value?.error) {
    rememberSearch(query.value)
  }
}
const selectActivity = (text: string) => {
  startQuery(text)
  rememberSearch(text)
  panel.value?.focus({ preventScroll: true })
}
const confirmRemove = (item?: SearchActivity) => {
  if (window.confirm(`${t('clear')}?\n${item?.text ?? t('activity.recent')}`)) {
    removeSearchActivity(item)
  }
}
const selectCategory = (type?: SearchCategory) => {
  if (state.value) {
    state.value.category = type
    if (!type) {
      state.value.expanded = []
    }
    if (results.value) {
      results.value.scrollTop = 0
    }
  }
}
const isExpanded = (type: SearchCategory, count: number) =>
  count <= showMoreFrom + 1 || state.value?.expanded.includes(type)
const expand = (type: SearchCategory) => {
  if (state.value) {
    state.value.expanded = [...state.value.expanded, type]
  }
}

const pageStateId = displayedPageStateId.value
let focused = false
watchPostEffect(() => {
  if (!focused && !isPreparing.value && input.value) {
    focused = true
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      panel.value?.focus({ preventScroll: true })
    } else {
      input.value.focus({ preventScroll: true })
      input.value.select()
    }
  }
})
onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  if (results.value && state.value) {
    results.value.scrollTop = state.value.scrollTop
  }
  if (tabs.value && state.value) {
    tabs.value.scrollLeft = state.value.tabsScrollLeft
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
  saveScroll()
  saveTabsScroll()
  rememberInput()
  if (panel.value) {
    // The closing panel can remain painted while focus returns to the page.
    panel.value.inert = true
    panel.value.setAttribute('aria-hidden', 'true')
  }
})
onUnmounted(() => {
  if (!modal.value && !isPreparing.value && displayedPageStateId.value === pageStateId) {
    const trigger = Array.from(document.querySelectorAll<HTMLElement>('[data-modal-trigger="search"]')).find(
      (element) => element.getClientRects().length
    )
    trigger?.focus({ preventScroll: true })
  }
})

const handleKeydown = (event: KeyboardEvent) => {
  if (isPreparing.value || event.defaultPrevented || event.isComposing) {
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    closeModal()
  } else if (event.key === 'Tab' && panel.value) {
    const controls = Array.from(
      panel.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea')
    ).filter((element) => element.getClientRects().length)
    const first = controls[0],
      last = controls[controls.length - 1]
    // A control such as Show more can disappear while it has focus.
    const outside = !panel.value.contains(document.activeElement)
    if (event.shiftKey && (outside || document.activeElement === first || document.activeElement === panel.value)) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && (outside || document.activeElement === last)) {
      event.preventDefault()
      first?.focus()
    }
  }
}
</script>
