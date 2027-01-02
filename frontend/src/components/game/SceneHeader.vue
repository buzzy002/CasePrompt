<script setup lang="ts">
import { api } from '../../api/index.js';
import PaperCard from '../common/PaperCard.vue';
import SceneImage from './SceneImage.vue';

// ENG-063: the player only sees the image, the title and the intro.
defineProps<{
  title: string;
  intro: string;
  image: string;
  // The intro is unfolded at the start of a game, then one click away.
  introOpen: boolean;
}>();
</script>

<template>
  <PaperCard compact class="flex min-h-0 flex-col">
    <SceneImage
      :src="api.imageUrl(image)"
      :alt="`Scene of ${title}`"
      class="aspect-video max-h-48 min-h-0 w-full shrink-[99] md:max-h-none"
    />
    <h1 class="mt-3 mb-1 shrink-0 font-bold">{{ title }}</h1>
    <details
      :open="introOpen"
      class="min-h-0 overflow-y-auto text-sm [scrollbar-width:thin]"
    >
      <summary class="cursor-pointer font-bold pointer-coarse:py-3">
        The case
      </summary>
      <p class="mt-2 mb-0 whitespace-pre-line">{{ intro }}</p>
    </details>
  </PaperCard>
</template>
