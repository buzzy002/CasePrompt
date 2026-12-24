<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode, GameSummary, Outcome, Phase } from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import { useStartGame } from '../composables/useStartGame.js';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const { startError, startingKey, startGame } = useStartGame();

const games = ref<GameSummary[] | null>(null);
const loadError = ref<ErrorCode | null>(null);

// The enum values never appear on screen (section 0).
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

// Text colours readable on paper only (DESIGN.md, section 2).
const OUTCOME_CLASSES: Record<Outcome, string> = {
  WIN: 'text-won',
  MIXED: 'text-mixed',
  LOSS: 'text-stamp',
};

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
    // The API sends the whole list, newest first (API-032): shown in the order received.
    games.value = await api.listGames();
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    loadError.value = errorCodeOf(error);
  }
}

onMounted(load);
</script>

<template>
  <section class="mx-auto flex max-w-3xl flex-col gap-6">
    <h1 class="text-2xl font-bold text-cream">My games</h1>

    <ErrorCard v-if="startError" :code="startError">
      <RouterLink
        v-if="startError === 'QUOTA_EXHAUSTED'"
        :to="{ name: 'plans' }"
        class="underline"
      >
        See the plans
      </RouterLink>
    </ErrorCard>

    <ErrorCard v-if="loadError" :code="loadError" />

    <p v-else-if="games === null" class="text-cream">Loading your games…</p>

    <p v-else-if="games.length === 0" class="text-cream">
      You have not played yet.
      <RouterLink
        :to="{ name: 'cases' }"
        class="font-bold text-kraft underline"
      >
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
            <!-- Every game stays readable, finished or not (ENG-080, ENG-081). -->
            <RouterLink
              :to="{ name: 'game', params: { gameId: game.id } }"
              class="font-bold underline"
            >
              {{ game.caseTitle }}
            </RouterLink>
            <p class="text-sm">
              <!-- The outcome is written out: the colour is never the only signal. -->
              <span
                v-if="game.phase === 'FINISHED' && game.outcome"
                class="font-bold"
                :class="OUTCOME_CLASSES[game.outcome]"
              >
                {{ OUTCOME_LABELS[game.outcome] }}
              </span>
              <template v-else>{{ PHASE_LABELS[game.phase] }}</template>
              · Started {{ formatDate(game.startedAt) }}
            </p>
          </div>

          <!-- Replaying is the same request as starting (ENG-082). "Starting…" is shown on
               the clicked row only, hence the game id as the key. -->
          <BaseButton
            v-if="game.phase === 'FINISHED'"
            variant="kraft"
            :disabled="startingKey !== null"
            @click="startGame(game.caseId, game.id)"
          >
            {{ startingKey === game.id ? 'Starting…' : 'Play again' }}
          </BaseButton>
          <BaseButton
            v-else
            :to="{ name: 'game', params: { gameId: game.id } }"
          >
            Resume
          </BaseButton>
        </li>
      </ul>
    </PaperCard>
  </section>
</template>
