<script setup lang="ts">
import { api } from '../../api/index.js';
import PaperCard from '../common/PaperCard.vue';

// ENG-063: the player only sees the image, the title and the intro.
defineProps<{
  title: string;
  intro: string;
  image: string;
}>();
</script>

<template>
  <PaperCard>
    <img
      :src="api.imageUrl(image)"
      :alt="`Scene of ${title}`"
      class="block w-full max-h-80 object-cover"
    />
    <h1 class="mt-6 mb-2 text-2xl font-bold">{{ title }}</h1>
    <p class="m-0 whitespace-pre-line">{{ intro }}</p>
  </PaperCard>
</template>
