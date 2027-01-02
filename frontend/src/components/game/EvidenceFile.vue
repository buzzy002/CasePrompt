<script setup lang="ts">
import { nextTick, ref, useId } from 'vue';
import { api } from '../../api/index.js';
import type { ItemView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';
import SceneImage from './SceneImage.vue';

// ENG-090: in the order received.
withDefaults(
  defineProps<{
    items: ItemView[];
    // Codes of the items gained by the last turn, labelled "New" (F7).
    newCodes?: string[];
  }>(),
  { newCodes: () => [] },
);

// Looking at an item (API-063): one open at a time, without any call to the API.
const openCode = ref<string | null>(null);
const panelId = useId();

function canOpen(item: ItemView): boolean {
  return item.description !== null || item.image !== null;
}

async function toggle(code: string): Promise<void> {
  openCode.value = openCode.value === code ? null : code;
  // In a low window, the last items would open below the edge of the screen.
  await nextTick();
  document.getElementById(panelId)?.scrollIntoView({ block: 'nearest' });
}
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
      <li v-for="item in items" :key="item.code">
        <!-- The whole line is the button; an item with nothing to show is a plain line. -->
        <component
          :is="canOpen(item) ? 'button' : 'div'"
          class="flex w-full gap-2 text-left"
          :class="{
            'cursor-pointer border-0 bg-transparent p-0 transition-colors hover:bg-paper-edge':
              canOpen(item),
          }"
          v-bind="
            canOpen(item)
              ? {
                  type: 'button',
                  'aria-expanded': openCode === item.code,
                  'aria-controls': openCode === item.code ? panelId : undefined,
                }
              : {}
          "
          @click="canOpen(item) && toggle(item.code)"
        >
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
          <svg
            v-if="canOpen(item)"
            class="mr-1 ml-auto h-3.5 w-3.5 shrink-0 self-center text-noir"
            viewBox="0 0 14 14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="6" cy="6" r="4.25" />
            <path d="M9.25 9.25 13 13" />
          </svg>
        </component>

        <!-- It scrolls when the text is long: focusable, so the keyboard can scroll it. From md
             up, its height leaves room for the scene image and the other items: 15 fit from
             870 px high. -->
        <div
          v-if="openCode === item.code"
          :id="panelId"
          role="group"
          :aria-label="item.name"
          tabindex="0"
          data-test="details"
          class="my-1 ml-5 flex max-h-56 flex-col gap-2 overflow-y-auto border-l-2 border-kraft-dark pl-3 md:max-h-[clamp(6rem,calc(100dvh-48rem),14rem)]"
        >
          <SceneImage
            v-if="item.image !== null"
            :src="api.imageUrl(item.image)"
            :alt="item.name"
            class="h-24 w-40 max-w-full shrink-0"
          />
          <p
            v-if="item.description !== null"
            class="m-0 break-words whitespace-pre-line"
          >
            {{ item.description }}
          </p>
        </div>
      </li>
    </ul>
  </PaperCard>
</template>
