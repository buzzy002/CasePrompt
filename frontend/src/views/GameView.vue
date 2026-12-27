<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { errorCodeOf } from '../api/errorMessages.js';
import { api } from '../api/index.js';
import type { ErrorCode, GameView, Outcome } from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import EvidenceFile from '../components/game/EvidenceFile.vue';
import SceneHeader from '../components/game/SceneHeader.vue';
import TurnHistory from '../components/game/TurnHistory.vue';
import { useStartGame } from '../composables/useStartGame.js';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const auth = useAuthStore();
const { startError, startingKey, startGame } = useStartGame();

const game = ref<GameView | null>(null);
const loadError = ref<ErrorCode | null>(null);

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

const status = computed(() => {
  const current = game.value;
  if (!current) return null;
  if (current.phase === 'FINISHED') {
    return { phase: 'Case closed', counter: null, low: false };
  }
  const investigating = current.phase === 'INVESTIGATION';
  const left = investigating
    ? current.actionsLeft
    : current.resolutionTurnsLeft;
  const [one, many] = investigating
    ? ['action', 'actions']
    : ['reply', 'replies'];
  return {
    phase: investigating ? 'Investigation' : 'Trial',
    counter: `${left} ${left === 1 ? one : many} left`,
    low: left <= 3,
  };
});

async function load(gameId: string): Promise<void> {
  game.value = null;
  loadError.value = null;
  startError.value = null;
  try {
    const loaded = await api.getGame(gameId);
    // Ignore an answer that arrives after the player moved to another game.
    if (route.params.gameId === gameId) game.value = loaded;
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    if (route.params.gameId === gameId) loadError.value = errorCodeOf(error);
  }
}

// The same component is reused when only the game id changes.
watch(
  () => route.params.gameId,
  (gameId) => {
    if (typeof gameId === 'string') void load(gameId);
  },
  { immediate: true },
);
</script>

<template>
  <section class="mx-auto flex w-full max-w-3xl flex-col gap-8">
    <ErrorCard v-if="loadError" :code="loadError">
      <RouterLink :to="{ name: 'games' }" class="block text-noir underline">
        My games
      </RouterLink>
    </ErrorCard>

    <p v-else-if="game === null" class="text-cream">Loading the game…</p>

    <template v-else>
      <SceneHeader
        :title="game.case.title"
        :intro="game.case.intro"
        :image="game.case.sceneImage"
      />

      <p v-if="status" class="flex flex-wrap gap-4 text-cream">
        <span>{{ status.phase }}</span>
        <span
          v-if="status.counter"
          :class="{ 'font-bold text-stamp-light': status.low }"
        >
          {{ status.counter }}
        </span>
      </p>

      <ErrorCard v-if="game.blocked" code="GAME_BLOCKED">
        <BaseButton
          class="mt-4 block"
          :disabled="startingKey !== null"
          @click="startGame(game.case.id)"
        >
          {{ startingKey !== null ? 'Starting…' : 'Start a new game' }}
        </BaseButton>
      </ErrorCard>

      <ErrorCard v-if="startError" :code="startError">
        <RouterLink
          v-if="startError === 'QUOTA_EXHAUSTED'"
          :to="{ name: 'plans' }"
          class="underline"
        >
          See the plans
        </RouterLink>
      </ErrorCard>

      <TurnHistory :history="game.history" />
      <EvidenceFile :items="game.evidenceFile" />

      <PaperCard v-if="game.phase === 'FINISHED' && game.ending">
        <h2
          class="mb-4 text-lg font-bold"
          :class="OUTCOME_CLASSES[game.ending.outcome]"
        >
          {{ OUTCOME_LABELS[game.ending.outcome] }}
        </h2>
        <p class="whitespace-pre-line text-noir">{{ game.ending.text }}</p>
      </PaperCard>
    </template>
  </section>
</template>