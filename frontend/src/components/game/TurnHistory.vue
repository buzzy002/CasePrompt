<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue';
import type { TurnView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';

const props = defineProps<{
  history: TurnView[];
}>();

const scroller = useTemplateRef<HTMLElement>('scroller');

// The "Trial" heading goes above the first turn of the resolution.
function startsTrial(index: number): boolean {
  return (
    props.history[index]?.phase === 'RESOLUTION' &&
    props.history[index - 1]?.phase !== 'RESOLUTION'
  );
}

// The last turn is the one being played: the panel opens on it, and follows a new one.
function showLastTurn(): void {
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
}

onMounted(showLastTurn);
watch(
  () => props.history.length,
  () => nextTick(showLastTurn),
);
</script>

<template>
  <PaperCard compact :has-paperclip="false" class="flex min-h-0 flex-col">
    <p v-if="history.length === 0" class="m-0">Nothing has happened yet.</p>

    <ol
      v-else
      ref="scroller"
      tabindex="0"
      aria-label="Turns"
      class="relative m-0 flex min-h-0 list-none flex-col gap-8 overflow-y-auto p-0 [scrollbar-width:thin] md:pr-4"
    >
      <li
        v-for="(turn, index) in history"
        :key="turn.number"
        class="flex flex-col gap-3"
      >
        <h3
          v-if="startsTrial(index)"
          class="m-0 text-center text-sm font-bold text-stamp"
        >
          Trial
        </h3>

        <!-- The player: a dark slip on the right. -->
        <div class="max-w-[85%] self-end bg-noir px-4 py-3 text-cream">
          <p class="m-0 text-xs font-bold text-kraft">You</p>
          <p class="mt-1 mb-0 whitespace-pre-line break-words">
            {{ turn.playerText }}
          </p>
        </div>

        <!-- The game master: written on the sheet. API-053: every narration has its label. -->
        <div class="max-w-[85%] border-l-[3px] border-kraft-dark pl-4">
          <p class="m-0 text-xs">
            <span class="font-bold">Game master</span> · AI-generated
          </p>
          <p class="mt-1 mb-0 whitespace-pre-line break-words">
            {{ turn.narration }}
          </p>
        </div>

        <!-- The case itself, never merged into the narration (ENG-060). -->
        <div
          v-if="turn.result !== null"
          class="border-l-[3px] border-stamp bg-kraft px-4 py-3 text-noir"
        >
          <p class="m-0 text-xs font-bold">What you found</p>
          <p
            data-test="result"
            class="mt-1 mb-0 italic whitespace-pre-line break-words"
          >
            {{ turn.result }}
          </p>
        </div>
      </li>
    </ol>
  </PaperCard>
</template>
