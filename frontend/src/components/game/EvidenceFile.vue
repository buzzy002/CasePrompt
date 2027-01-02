<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import type { ItemView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';

// ENG-090: names only, in the order received.
const props = withDefaults(
  defineProps<{
    items: ItemView[];
    // Codes of the items gained by the last turn, labelled "New" (F7).
    newCodes?: string[];
  }>(),
  { newCodes: () => [] },
);

// Below md the list is folded, so that the file can stay at the top of the screen.
const open = ref(false);
const id = useId();

const newCount = computed(
  () => props.items.filter((item) => props.newCodes.includes(item.code)).length,
);
</script>

<template>
  <PaperCard compact :has-paperclip="false" class="max-md:py-2">
    <div
      class="flex items-center justify-between gap-3 md:mb-2 md:items-baseline"
    >
      <h2 class="m-0 text-lg font-bold whitespace-nowrap">Evidence file</h2>
      <!-- What the red mark means; each marked item says it to screen readers. -->
      <p
        v-if="items.some((item) => item.evidence)"
        class="m-0 text-xs font-bold whitespace-nowrap text-stamp"
        :class="{ 'max-md:hidden': !open }"
        aria-hidden="true"
      >
        ■ evidence
      </p>
      <button
        type="button"
        class="flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-sm font-bold underline md:hidden"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <!-- Once open, the list shows the count and labels the new items itself. -->
        <span
          v-if="newCount > 0 && !open"
          data-test="new-count"
          class="bg-kraft px-1.5 text-xs"
        >
          +{{ newCount }}
        </span>
        {{ open ? 'Hide' : `Show (${items.length})` }}
      </button>
    </div>

    <p
      v-if="items.length === 0"
      :id="id"
      class="m-0 text-sm"
      :class="{ 'max-md:hidden': !open }"
    >
      Nothing in the file yet.
    </p>

    <!-- Below md, an open list scrolls by itself, so that the game stays in sight.
         "relative" keeps the sr-only words inside it. -->
    <ul
      v-else
      :id="id"
      class="relative m-0 flex list-none flex-col gap-0.5 p-0 text-sm max-md:max-h-[40dvh] max-md:overflow-y-auto"
      :class="{ 'max-md:hidden': !open }"
    >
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
