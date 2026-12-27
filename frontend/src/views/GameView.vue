<script setup lang="ts">
import {
  computed,
  nextTick,
  onUnmounted,
  ref,
  useTemplateRef,
  watch,
} from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { errorCodeOf } from '../api/errorMessages.js';
import { api } from '../api/index.js';
import type { ErrorCode, GameView, TurnResult } from '../api/types.js';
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
import TurnInput from '../components/game/TurnInput.vue';
import { useStartGame } from '../composables/useStartGame.js';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const auth = useAuthStore();
const { startError, startingKey, startGame } = useStartGame();

const game = ref<GameView | null>(null);
const loadError = ref<ErrorCode | null>(null);

const column = useTemplateRef<HTMLElement>('column');

// How long the items just gained keep their "New" label.
const NEW_ITEMS_MS = 8000;
const newCodes = ref<string[]>([]);
let newItemsTimer: ReturnType<typeof setTimeout> | undefined;

// The investigation ended while the player was on this page.
const trialNotice = ref(false);
// After WRONG_PHASE the reloaded game may have left the investigation: the input stays all the
// same, because it holds the player's text (API-050).
const keepInput = ref(false);

const showInput = computed(
  () =>
    keepInput.value ||
    (game.value?.phase === 'INVESTIGATION' && !game.value.blocked),
);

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
  trialNotice.value = false;
  keepInput.value = false;
  markNew([]);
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

function markNew(codes: string[]): void {
  clearTimeout(newItemsTimer);
  newCodes.value = codes;
  if (codes.length > 0) {
    newItemsTimer = setTimeout(() => (newCodes.value = []), NEW_ITEMS_MS);
  }
}
onUnmounted(() => clearTimeout(newItemsTimer));

// ENG-060: a turn answers with what changed, not with the whole game.
function applyTurn(result: TurnResult): void {
  const current = game.value;
  if (!current) return;
  trialNotice.value =
    current.phase === 'INVESTIGATION' && result.game.phase === 'RESOLUTION';
  current.history.push(result.turn);
  // Items gained together are ordered by id (ENG-090), as when the game is loaded.
  current.evidenceFile.push(
    ...[...result.itemsGained].sort((a, b) => (a.code < b.code ? -1 : 1)),
  );
  Object.assign(current, result.game);
  markNew(result.itemsGained.map((item) => item.code));
  // On a small screen the page scrolls: show the new turn, just above the input.
  void nextTick(() => column.value?.scrollIntoView({ block: 'end' }));
}

// WRONG_PHASE: the game moved on elsewhere (another tab). It is read again in the background,
// without going through load(), which would remove the input and the text in it (API-050).
async function onTurnError(code: ErrorCode): Promise<void> {
  const current = game.value;
  if (code !== 'WRONG_PHASE' || !current) return;
  keepInput.value = true;
  try {
    const loaded = await api.getGame(current.id);
    // Ignore an answer that arrives after the player moved to another game.
    if (game.value !== current) return;
    trialNotice.value =
      current.phase === 'INVESTIGATION' && loaded.phase === 'RESOLUTION';
    game.value = loaded;
  } catch (error) {
    // The message of WRONG_PHASE is already on screen and asks to reload the page.
    auth.handleApiError(error);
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
          :new-codes="newCodes"
          class="order-last md:order-none md:shrink-0"
        />
      </aside>

      <div ref="column" class="flex min-h-0 min-w-0 flex-col gap-4 md:grow">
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

        <!-- On paper: text-stamp is unreadable on the desk (DESIGN.md, section 2). -->
        <PaperCard
          v-if="trialNotice"
          compact
          :has-paperclip="false"
          class="shrink-0"
        >
          <p
            role="status"
            data-test="trial-notice"
            class="m-0 text-center text-sm font-bold text-stamp"
          >
            The investigation is over. Time for the trial.
          </p>
        </PaperCard>

        <!-- On a small screen the input stays at the bottom (DESIGN.md, section 8). -->
        <div
          v-if="showInput"
          class="sticky bottom-[env(safe-area-inset-bottom)] z-10 shrink-0 md:static"
        >
          <TurnInput
            :game-id="game.id"
            :max-length="game.playerTextMax"
            mode="investigation"
            @result="applyTurn"
            @error="onTurnError"
          />
        </div>
      </div>
    </template>
  </section>
</template>
