<template>
  <TopModalPanel
    ref="panel"
    name="search"
    :title="t('search')"
    trigger-selector='[data-modal-trigger="search"]'
    :initial-focus="focusSearch"
    :initial-scroll-top="initialScrollTop"
    @scroll="saveScroll">
    <template #header>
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
          :value="draft"
          :placeholder="`${t('search.placeholder')}…`"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          data-lpignore="true"
          data-gramm="false"
          class="min-w-0 flex-1 resize-none overflow-hidden leading-7 whitespace-nowrap selection:bg-fuchsia-50 placeholder:text-slate-400 placeholder:italic focus:outline-hidden dark:selection:bg-sky-950 dark:placeholder:text-gray-600"
          @beforeinput="onBeforeInput"
          @input="onInput"
          @blur="rememberInput"
          @keydown.enter="finishInput" />
        <div class="flex size-10 shrink-0 items-center justify-center">
          <span v-if="state?.loading" role="status" class="flex size-3">
            <SpinnerIcon aria-hidden="true" class="size-full stroke-2 motion-safe:animate-spin" />
            <span class="sr-only">{{ displayedLocale.loading }}</span>
          </span>
          <button
            v-else-if="draft"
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
    </template>
    <div id="search-results" class="flex flex-col" :aria-busy="state?.loading || false">
      <PageError v-if="state?.error" scope="inline" :code="state.error" class="mx-2" />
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
          <SearchResult v-for="item in selectedGroup.items" :key="item.id" :type="selectedGroup.type" :item="item" />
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
            <SearchResult v-for="group in groups" :key="group.type" :type="group.type" :item="group.items[0]!" badge />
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
  </TopModalPanel>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'

import BulbIcon from '@/assets/icons/bulb.svg?component'
import CloseIcon from '@/assets/icons/close.svg?component'
import SearchIcon from '@/assets/icons/search.svg?component'
import SpinnerIcon from '@/assets/icons/spinner.svg?component'
import TrashIcon from '@/assets/icons/trash.svg?component'

import { displayedLocale, t } from '@/i18n'
import {
  type SearchActivity,
  type SearchCategory,
  categoryLabel,
  latestSearch,
  rememberSearch,
  removeLineBreaks,
  removeSearchActivity,
  search,
  searchActivity,
} from '@/utils/search'

import I18nT from '@/components/I18nT.vue'
import PageError from '@/components/PageError.vue'
import SearchResult from '@/components/SearchResult.vue'
import TopModalPanel from '@/components/TopModalPanel.vue'

const { position } = defineProps<{ position: number }>()
const state = computed(() => (latestSearch.value?.position === position ? latestSearch.value : undefined))
const draft = ref(state.value?.draft ?? '')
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
  input = useTemplateRef('searchInput'),
  tabs = useTemplateRef('tabs')
let edited = false

const initialScrollTop = state.value?.scrollTop
const saveScroll = (top: number) => {
  if (state.value) {
    state.value.scrollTop = top
  }
}
const saveTabsScroll = () => {
  if (state.value && tabs.value) {
    state.value.tabsScrollLeft = tabs.value.scrollLeft
  }
}
const updateInput = (text: string) => {
  draft.value = removeLineBreaks(text)
  if (search(position, draft.value)) {
    edited = true
    panel.value?.scrollToTop()
  }
}
const onInput = (event: Event) => {
  const field = event.currentTarget as HTMLTextAreaElement
  const { value } = field
  updateInput(value)
  if (value !== draft.value) {
    const { selectionStart, selectionEnd, selectionDirection } = field
    const start = removeLineBreaks(value.slice(0, selectionStart)).length
    const end = start + removeLineBreaks(value.slice(selectionStart, selectionEnd)).length
    field.value = draft.value
    field.setSelectionRange(start, end, selectionDirection)
  }
}
const onBeforeInput = (event: InputEvent) => {
  const isTransfer = event.inputType === 'insertFromDrop' || event.inputType === 'insertFromPaste'
  if (!isTransfer || !event.cancelable || event.defaultPrevented || event.isComposing) {
    return
  }

  const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? ''
  const line = removeLineBreaks(text)
  if (line !== text) {
    const field = event.currentTarget as HTMLTextAreaElement
    // Chromium ends the current typing group when the selection is reapplied.
    field.setSelectionRange(field.selectionStart, field.selectionEnd, field.selectionDirection)
    if (document.execCommand?.('insertText', false, line)) {
      const end = field.selectionEnd
      field.setSelectionRange(end, end)
      // Firefox can skip the input event for dropped text inserted this way.
      updateInput(field.value)
      event.preventDefault()
    }
  }
}
const clearInput = () => {
  updateInput('')
  input.value?.focus({ preventScroll: true })
}
const finishInput = (event: KeyboardEvent) => {
  if (!event.isComposing) {
    event.preventDefault()
    panel.value?.focus()
  }
}
const rememberInput = () => {
  if (edited && !state.value?.error) {
    rememberSearch(draft.value)
  }
}
const selectActivity = (text: string) => {
  updateInput(text)
  rememberSearch(text)
  panel.value?.focus()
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
    panel.value?.scrollToTop()
  }
}
const isExpanded = (type: SearchCategory, count: number) =>
  count <= showMoreFrom + 1 || state.value?.expanded.includes(type)
const expand = (type: SearchCategory) => {
  if (state.value) {
    state.value.expanded = [...state.value.expanded, type]
  }
}

const focusSearch = (element: HTMLElement) => {
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    element.focus({ preventScroll: true })
  } else {
    input.value?.focus({ preventScroll: true })
    input.value?.select()
  }
}

onMounted(() => {
  if (tabs.value && state.value) {
    tabs.value.scrollLeft = state.value.tabsScrollLeft
  }
})
onBeforeUnmount(() => {
  saveTabsScroll()
  rememberInput()
})
</script>
