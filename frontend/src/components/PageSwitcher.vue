<template>
  <div
    class="relative flex w-fit max-w-full items-center gap-2 rounded-sm text-2xl font-medium capitalize outline-0 outline-offset-4 outline-sky-500 outline-dashed has-focus-visible:not-has-open:outline-2">
    <h1 class="min-w-0 wrap-anywhere">{{ t(title) }}</h1>
    <select
      :aria-label="t('page')"
      class="peer absolute inset-0 z-1 size-full cursor-pointer appearance-none bg-white px-3 opacity-0 open:min-w-max dark:bg-gray-800"
      @change="changePage">
      <option value="">{{ t(title) }}</option>
      <option v-for="option in options" :key="option.title" :value="resolve(option.to).fullPath">
        {{ t(option.title) }}
      </option>
    </select>
    <ChevronIcon
      aria-hidden="true"
      class="size-4 scale-x-75 rotate-90 ease-in-out motion-safe:duration-300 motion-safe:peer-open:rotate-270"
      stroke-width="1.3" />
  </div>
</template>

<script setup lang="ts">
import ChevronIcon from '@/assets/icons/chevron.svg?component'

import { type I18nKey, t } from '@/i18n'
import { type PageLocation, useNavigation } from '@/router/navigation'

defineProps<{ title: I18nKey; options: readonly { title: I18nKey; to: PageLocation }[] }>()
const { resolve, openPage } = useNavigation()

const changePage = (event: Event) => {
  const select = event.currentTarget as HTMLSelectElement
  const path = select.value
  if (path) {
    // Back can cancel navigation while the source page is still displayed.
    select.value = ''
    void openPage(path).catch(console.error)
  }
}
</script>
