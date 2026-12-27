<script setup lang="ts">
import type { ItemView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';

// ENG-090: names only, in the order received.
defineProps<{
  items: ItemView[];
}>();
</script>

<template>
  <PaperCard>
    <h2 class="mt-0 mb-4 text-lg font-bold">Evidence file</h2>

    <p v-if="items.length === 0" class="m-0">Nothing in the file yet.</p>

    <ul v-else class="m-0 p-0 list-none flex flex-col gap-2">
      <li
        v-for="item in items"
        :key="item.code"
        class="flex flex-wrap items-center gap-3"
      >
        <span>{{ item.name }}</span>
        <span
          v-if="item.evidence"
          class="bg-stamp text-cream text-xs font-bold px-2 py-0.5"
        >
          Evidence
        </span>
      </li>
    </ul>
  </PaperCard>
</template>
