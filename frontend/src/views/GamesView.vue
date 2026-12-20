<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { messageFor } from '../api/errorMessages.js';
import type {
  ErrorCode,
  GameSummary,
  Outcome,
  Phase,
} from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import PaperCard from '../components/common/PaperCard.vue';

const router = useRouter();

const games = ref<GameSummary[] | null>(null);
const loadError = ref<ErrorCode | null>(null);
const startError = ref<ErrorCode | null>(null);
const startingCaseId = ref<string | null>(null);

const PHASE_LABELS: Record<Phase, string> = {
  INVESTIGATION: 'Investigation',
  RESOLUTION: 'Trial',
  FINISHED: 'Finished',
};

const OUTCOME_LABELS: Record<Outcome, string> = {
  WIN: 'Won',
  MIXED: 'Mixed',
  LOSS: 'Lost',
};

function codeOf(error: unknown): ErrorCode {
  return error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function load(): Promise<void> {
  loadError.value = null;
  try {
    // Already newest first (API-032): shown in the order received.
    games.value = await api.listGames();
  } catch (error) {
    loadError.value = codeOf(error);
  }
}

// Replaying a case is the same operation as starting it (ENG-082).
async function playAgain(caseId: string): Promise<void> {
  if (startingCaseId.value !== null) return;
  startingCaseId.value = caseId;
  startError.value = null;
  try {
    const game = await api.startGame(caseId);
    await router.push({ name: 'game', params: { gameId: game.id } });
  } catch (error) {
    startError.value = codeOf(error);
  } finally {
    startingCaseId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <section class="mx-auto flex max-w-3xl flex-col gap-6">
    <h1 class="text-2xl font-bold text-cream">My games</h1>

    <PaperCard v-if="startError" :has-paperclip="false">
      <p role="alert" class="text-sm font-bold text-stamp">
        {{ messageFor(startError) }}
        <RouterLink
          v-if="startError === 'QUOTA_EXHAUSTED'"
          :to="{ name: 'plans' }"
          class="underline"
        >
          See the plans
        </RouterLink>
      </p>
    </PaperCard>

    <PaperCard v-if="loadError" :has-paperclip="false">
      <p role="alert" class="text-sm font-bold text-stamp">
        {{ messageFor(loadError) }}
      </p>
    </PaperCard>

    <p v-else-if="games === null" class="text-cream">Loading your games…</p>

    <p v-else-if="games.length === 0" class="text-cream">
      You have not played yet.
      <RouterLink :to="{ name: 'cases' }" class="font-bold text-kraft underline">
        Pick a case
      </RouterLink>
    </p>

    <PaperCard v-else>
      <ul class="divide-y divide-noir/20 text-noir">
        <li
          v-for="game in games"
          :key="game.id"
          class="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <RouterLink
              :to="{ name: 'game', params: { gameId: game.id } }"
              class="font-bold underline"
            >
              {{ game.caseTitle }}
            </RouterLink>
            <p class="text-sm">
              <template v-if="game.phase === 'FINISHED' && game.outcome">
                <span
                  :class="game.outcome === 'LOSS' ? 'font-bold text-stamp' : 'font-bold'"
                >
                  {{ OUTCOME_LABELS[game.outcome] }}
                </span>
              </template>
              <template v-else>{{ PHASE_LABELS[game.phase] }}</template>
              · Started {{ formatDate(game.startedAt) }}
            </p>
          </div>

          <BaseButton
            v-if="game.phase === 'FINISHED'"
            variant="kraft"
            :disabled="startingCaseId !== null"
            @click="playAgain(game.caseId)"
          >
            {{ startingCaseId === game.caseId ? 'Starting…' : 'Play again' }}
          </BaseButton>
          <!-- A link, not a button: it navigates. Same size and look as BaseButton "primary"
               (py-2.5 px-5, tracking-wide). The hover stays noir/80 until the hard-coded
               BaseButton hover colour moves into the theme (DESIGN.md, section 11). -->
          <RouterLink
            v-else
            :to="{ name: 'game', params: { gameId: game.id } }"
            class="bg-noir px-5 py-2.5 text-center text-sm font-bold tracking-wide text-cream transition-colors duration-150 hover:bg-noir/80"
          >
            Resume
          </RouterLink>
        </li>
      </ul>
    </PaperCard>
  </section>
</template>