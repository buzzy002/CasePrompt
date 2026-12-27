<script setup lang="ts">
import type { ItemView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';

// ENG-090: names only, in the order received.
withDefaults(
  defineProps<{
    items: ItemView[];
    // Codes of the items gained by the last turn, labelled "New" (F7).
    newCodes?: string[];
  }>(),
  { newCodes: () => [] },
);
</script>

<template>
  <PaperCard compact :has-paperclip="false">
    <div class="mb-2 flex items-baseline justify-between gap-4">
      <h2 class="m-0 text-lg font-bold">Evidence file</h2>
      <!-- What the red mark means; each marked item says it to screen readers. -->
      <p
        v-if="items.some((item) => item.evidence)"
        class="m-0 text-xs font-bold text-stamp"
        aria-hidden="true"
      >
        ■ evidence
      </p>
    </div>

    <p v-if="items.length === 0" class="m-0 text-sm">
      Nothing in the file yet.
    </p>

    <ul v-else class="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
      <li v-for="item in items" :key="item.code" class="flex gap-2">
        <span class="w-3 shrink-0 text-stamp" aria-hidden="true">{{
          item.evidence ? '■' : ''
        }}</span>
        <span :class="{ 'font-bold': item.evidence }">{{ item.name }}</span>
        <span v-if="item.evidence" class="sr-only">Evidence</span>
        <span
          v-if="newCodes.includes(item.code)"
          data-test="new"
          class="shrink-0 self-center bg-kraft px-1.5 pt-0.5 text-xs font-bold text-noir"
        >
          New
        </span>
      </li>
    </ul>
  </PaperCard>
</template>
