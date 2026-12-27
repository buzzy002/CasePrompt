<script setup lang="ts">
import type { TurnView } from '../../api/types.js';
import PaperCard from '../common/PaperCard.vue';

defineProps<{
  history: TurnView[];
}>();
</script>

<template>
  <PaperCard :has-paperclip="false">
    <h2 class="mt-0 mb-6 text-lg font-bold">History</h2>

    <p v-if="history.length === 0" class="m-0">Nothing has happened yet.</p>

    <ol v-else class="m-0 p-0 list-none flex flex-col gap-8">
      <li
        v-for="turn in history"
        :key="turn.number"
        class="flex flex-col gap-3"
      >
        <p
          class="m-0 self-end max-w-[85%] text-right whitespace-pre-line break-words"
        >
          <span class="sr-only">You: </span>{{ turn.playerText }}
        </p>

        <div class="max-w-[85%] border-l-[3px] border-kraft pl-3">
          <span class="block text-xs font-bold uppercase">AI-generated</span>
          <p class="mt-1 mb-0 whitespace-pre-line break-words">
            {{ turn.narration }}
          </p>
        </div>

        <p
          v-if="turn.result !== null"
          data-test="result"
          class="m-0 bg-kraft text-noir italic p-3 whitespace-pre-line break-words"
        >
          {{ turn.result }}
        </p>
      </li>
    </ol>
  </PaperCard>
</template>
