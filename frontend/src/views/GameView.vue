<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { errorCodeOf } from '../api/errorMessages.js';
import { api } from '../api/index.js';
import type { ErrorCode, GameView } from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import EvidenceFile from '../components/game/EvidenceFile.vue';
import FolderPanel from '../components/game/FolderPanel.vue';
import {
  OUTCOME_CLASSES,
  OUTCOME_LABELS,
} from '../components/game/outcomes.js';
import SceneHeader from '../components/game/SceneHeader.vue';
import TurnHistory from '../components/game/TurnHistory.vue';
import { useStartGame } from '../composables/useStartGame.js';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const auth = useAuthStore();
const { startError, startingKey, startGame } = useStartGame();

const game = ref<GameView | null>(null);
const loadError = ref<ErrorCode | null>(null);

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
  <!-- From md up: two columns filling the window, where only the panels scroll. Below: one
       column, the scene, the game, then the evidence (DESIGN.md, section 8). -->
  <section
    class="mx-auto w-full max-w-6xl"
    :class="{
      'flex flex-col gap-6 md:min-h-[30rem] md:flex-1 md:basis-0 md:flex-row':
        game !== null,
    }"
  >
    <ErrorCard v-if="loadError" :code="loadError">
      <RouterLink :to="{ name: 'games' }" class="block text-noir underline">
        My games
      </RouterLink>
    </ErrorCard>

    <p v-else-if="game === null" class="text-cream">Loading the game…</p>

    <template v-else>
      <!-- On a small screen this wrapper vanishes, and the evidence goes after the game.
           On a large one, the image gives up its height first, so the evidence shows whole. -->
      <aside
        class="contents md:flex md:min-h-0 md:w-68 md:shrink-0 md:flex-col md:gap-4 lg:w-88"
      >
        <SceneHeader
          :title="game.case.title"
          :intro="game.case.intro"
          :image="game.case.sceneImage"
          :intro-open="game.history.length === 0"
          class="md:min-h-26"
        />
        <EvidenceFile
          :items="game.evidenceFile"
          class="order-last md:order-none md:shrink-0"
        />
      </aside>

      <div class="flex min-h-0 min-w-0 flex-col gap-4 md:grow">
        <ErrorCard v-if="game.blocked" code="GAME_BLOCKED" class="shrink-0">
          <BaseButton
            class="mt-4 block"
            :disabled="startingKey !== null"
            @click="startGame(game.case.id)"
          >
            {{ startingKey !== null ? 'Starting…' : 'Start a new game' }}
          </BaseButton>
        </ErrorCard>

        <ErrorCard v-if="startError" :code="startError" class="shrink-0">
          <RouterLink
            v-if="startError === 'QUOTA_EXHAUSTED'"
            :to="{ name: 'plans' }"
            class="underline"
          >
            See the plans
          </RouterLink>
        </ErrorCard>

        <!-- The end of the story comes first, before the history. -->
        <PaperCard
          v-if="game.phase === 'FINISHED' && game.ending"
          compact
          class="flex flex-col md:max-h-1/2 md:shrink-0"
        >
          <h2
            class="mt-0 mb-2 shrink-0 text-xl font-bold"
            :class="OUTCOME_CLASSES[game.ending.outcome]"
          >
            {{ OUTCOME_LABELS[game.ending.outcome] }}
          </h2>
          <p class="m-0 min-h-0 overflow-y-auto whitespace-pre-line">
            {{ game.ending.text }}
          </p>
        </PaperCard>

        <FolderPanel title="History" class="md:flex-1">
          <template #aside>
            <p
              v-if="status"
              class="m-0 flex flex-col items-end whitespace-nowrap text-cream lg:flex-row lg:items-baseline lg:gap-6"
            >
              <span class="font-bold">{{ status.phase }}</span>
              <!-- stamp-light on the desk only in bold and text-xl (DESIGN.md, section 2). -->
              <span
                v-if="status.counter"
                data-test="counter"
                :class="{ 'text-xl font-bold text-stamp-light': status.low }"
              >
                {{ status.counter }}
              </span>
            </p>
          </template>
          <TurnHistory :history="game.history" class="grow" />
        </FolderPanel>
      </div>
    </template>
  </section>
</template>
