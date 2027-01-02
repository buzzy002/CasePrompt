<script setup lang="ts">
import { useTemplateRef } from 'vue';

// The scene image; a click shows it whole, over the page.
defineProps<{
  src: string;
  alt: string;
}>();

// Two roots (the button and the dialog): the caller's classes go on the button.
defineOptions({ inheritAttrs: false });

// A native dialog: Escape closes it, and the focus stays inside, then comes back.
const viewer = useTemplateRef('viewer');
</script>

<template>
  <button
    v-bind="$attrs"
    type="button"
    class="relative block cursor-zoom-in overflow-hidden border-0 bg-transparent p-0"
    @click="viewer?.showModal()"
  >
    <img :src="src" :alt="alt" class="block h-full w-full object-cover" />
    <span
      class="absolute right-0 bottom-0 bg-noir px-2 py-1 text-xs font-bold text-cream"
    >
      Enlarge
    </span>
  </button>

  <Teleport to="body">
    <!-- The page stays visible around the image, blurred and darkened. -->
    <dialog
      ref="viewer"
      :aria-label="alt"
      class="m-auto max-h-none max-w-none cursor-zoom-out overflow-visible border-0 bg-transparent p-0 font-mono backdrop:cursor-zoom-out backdrop:bg-noir/30 backdrop:backdrop-blur-sm"
      @click="viewer?.close()"
    >
      <img
        :src="src"
        :alt="alt"
        class="block max-h-[75dvh] max-w-[92vw] md:max-w-[80vw] border-4 border-paper"
      />
      <button
        type="button"
        class="absolute top-0 right-0 cursor-pointer border-0 bg-noir px-4 py-2 font-bold text-cream pointer-coarse:min-h-11"
      >
        Close
      </button>
    </dialog>
  </Teleport>
</template>
