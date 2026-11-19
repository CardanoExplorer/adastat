<template>
  <a
    :href="destination.href"
    :class="{ 'router-link-active': isActive, 'router-link-exact-active': isExactActive }"
    :aria-current="isCurrentPage ? 'page' : undefined"
    @click="navigate">
    <slot />
  </a>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RouteParams, RouteRecordNormalized } from 'vue-router'

import { useNavigation, type PageLocation } from '@/router/useNavigation'

const { to } = defineProps<{ to: PageLocation }>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const { route, resolve, openPage } = useNavigation()
const destination = computed(() => resolve(to))
const originalRecord = (record: RouteRecordNormalized) => record.aliasOf ?? record
const includesParams = (outer: RouteParams, inner: RouteParams) =>
  Object.entries(inner).every(([key, value]) => {
    // An omitted optional parameter and its explicit empty value resolve to the same URL.
    const expected = Array.isArray(value) ? value : value ? [value] : []
    const current = outer[key]
    const actual = Array.isArray(current) ? current : current ? [current] : []
    return actual.length === expected.length && actual.every((part, index) => part === expected[index])
  })
const activeRecordIndex = computed(() => {
  const matched = destination.value.matched
  const target = matched.at(-1)
  if (target) {
    const index = route.value.matched.findIndex((record) => originalRecord(record) === originalRecord(target))
    if (index >= 0) {
      return index
    }
    // A default child also represents its parent when a sibling page is displayed.
    const parent = matched.at(-2)
    if (
      parent &&
      originalRecord(target).path === originalRecord(parent).path &&
      route.value.matched.at(-1)?.path !== originalRecord(parent).path
    ) {
      return route.value.matched.findIndex((record) => originalRecord(record) === originalRecord(parent))
    }
  }
  return -1
})
const isActive = computed(
  () => activeRecordIndex.value >= 0 && includesParams(route.value.params, destination.value.params)
)
const isExactActive = computed(
  () =>
    isActive.value &&
    activeRecordIndex.value === route.value.matched.length - 1 &&
    includesParams(destination.value.params, route.value.params)
)
// Pagination and fragment links can share a route record without pointing to the current page location.
const isCurrentPage = computed(
  () => isExactActive.value && destination.value.fullPath === resolve(route.value.fullPath).fullPath
)

const navigate = (event: MouseEvent) => {
  emit('click', event)
  const anchor = event.currentTarget as HTMLAnchorElement
  const target = anchor.target.toLowerCase()
  if (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !anchor.hasAttribute('download') &&
    (!target || target === '_self')
  ) {
    event.preventDefault()
    void openPage(to).catch(console.error)
  }
}
</script>
