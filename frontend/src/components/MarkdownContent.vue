<template>
  <!-- The API converts vote metadata with md2html before returning these fields. -->
  <div
    class="prose prose-sm max-w-none wrap-anywhere dark:prose-invert prose-code:before:content-none prose-code:after:content-none prose-pre:bg-transparent prose-pre:wrap-normal prose-pre:text-inherit prose-table:wrap-normal [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-2 [&_.katex-display]:wrap-normal"
    v-html="html" />
</template>

<script setup lang="ts">
import 'katex/dist/katex.css'

defineProps<{ html: string }>()
</script>
