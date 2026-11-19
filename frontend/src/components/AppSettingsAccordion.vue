<template>
  <div class="mt-2 bg-sky-50 sm:mt-4 md:mt-6 dark:bg-slate-900">
    <button
      :id="`${id}-trigger`"
      type="button"
      :aria-expanded="visible"
      :aria-controls="id"
      class="flex w-full gap-4 rounded-xl bg-white p-4 text-left dark:bg-gray-800"
      @click="visible = !visible">
      <component
        :is="icon"
        aria-hidden="true"
        class="mt-1.5 size-7 shrink-0"
        stroke-width="1.3"
        stroke="url(#gradient-sky)" />
      <span>
        {{ title }}
        <span class="mt-px block text-2xs text-slate-500 dark:text-gray-400">{{ desc }}</span>
      </span>
      <ChevronIcon
        aria-hidden="true"
        class="mt-1.5 ml-auto size-7 shrink-0 px-1.5 ease-in-out motion-safe:duration-300"
        preserveAspectRatio="none"
        :class="{ 'rotate-90': visible }" />
    </button>

    <Transition
      enter-from-class="grid-rows-[0fr] opacity-0"
      enter-to-class="grid-rows-[1fr]"
      enter-active-class="ease-in-out motion-safe:duration-300"
      leave-from-class="grid-rows-[1fr]"
      leave-to-class="grid-rows-[0fr] opacity-0"
      leave-active-class="ease-in-out motion-safe:duration-300">
      <div
        v-show="visible"
        :id="id"
        :inert="!visible"
        role="group"
        :aria-labelledby="`${id}-trigger`"
        class="grid overflow-hidden px-3">
        <div class="-mx-1 min-h-0 min-w-0 text-slate-700 dark:text-gray-300">
          <slot />
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, useId, type Component } from 'vue'

import ChevronIcon from '@/assets/icons/chevron.svg?component'

defineProps<{
  icon: Component
  title: string
  desc: string
}>()

const id = useId()
const visible = ref(false)
</script>
