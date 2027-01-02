<script setup lang="ts">
import { api } from '../../api/index.js';
import PaperCard from '../common/PaperCard.vue';
import SceneImage from './SceneImage.vue';

defineProps<{
  character: string;
  title: string;
  image: string;
}>();
</script>

<template>
  <PaperCard compact class="flex min-h-0 flex-col">
    <SceneImage
      :src="api.imageUrl(image)"
      :alt="`Courtroom of ${character}`"
      class="aspect-video max-h-48 min-h-0 w-full shrink-[99] md:max-h-none md:min-h-24"
    />
    <h1 class="mt-3 mb-1 shrink-0 font-bold">{{ character }}</h1>
    <p class="m-0 shrink-0 text-sm">{{ title }}</p>
  </PaperCard>
</template>
