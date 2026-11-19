<template>
  <template v-if="url">
    <component
      :is="href ? 'a' : 'span'"
      :href="href"
      :target="href ? '_blank' : undefined"
      :rel="href ? 'noopener noreferrer' : undefined"
      :title="url"
      class="mb-1 block w-72 max-w-[30vw] truncate font-medium"
      :class="{ 'text-sky-500 underline dark:text-cyan-400': href }">
      {{ url }}
    </component>
    <div v-if="hash" class="w-40 max-w-[30vw] truncate text-xs font-light" :title="hash">{{ hash }}</div>
  </template>
  <template v-else>–</template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const { url, hash } = defineProps<{ url: string | null; hash: string | null }>()
const href = computed(() => {
  if (url) {
    try {
      let target = url.trim()
      if (target.length === 0 || /[\r\n\t]/.test(target)) {
        return null
      }
      const ipfsGateway = (import.meta.env.VITE_IPFS_GATEWAY || '').replace(/\/+$/, '')
      if (/^ipfs:\/\//i.test(target)) {
        const path = target.slice(7)
        target = ipfsGateway + (path.startsWith('ipfs/') || path.startsWith('ipns/') ? '/' : '/ipfs/') + path
      } else if (/^ar:\/\//i.test(target)) {
        target = import.meta.env.VITE_ARWEAVE_GATEWAY.replace(/\/+$/, '') + '/' + target.slice(5)
      } else if (target.startsWith('/')) {
        target = (import.meta.env.VITE_LOCAL_GATEWAY || window.location.origin).replace(/\/+$/, '') + target
      } else if (!/^[a-z][a-z\d+.-]*:/i.test(target)) {
        // Retain support for legacy metadata containing a bare IPFS identifier.
        target = ipfsGateway + '/ipfs/' + target
      }
      const parsed = new URL(target)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href
      }
    } catch {
      // Keep malformed or unsupported metadata URLs visible as plain text.
    }
  }
  return null
})
</script>
