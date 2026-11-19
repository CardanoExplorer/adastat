<template>
  <a :href="destination.href" :aria-current="isCurrentPage ? 'page' : undefined" @click="navigate">
    <slot />
  </a>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useNavigation, type PageLocation } from '@/router/useNavigation'

const { to } = defineProps<{ to: PageLocation }>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const { route, resolve, openPage } = useNavigation()
const destination = computed(() => resolve(to))
// Pagination and fragment links can share a route record without pointing to the current page location.
const isCurrentPage = computed(() => destination.value.fullPath === resolve(route.value.fullPath).fullPath)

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
