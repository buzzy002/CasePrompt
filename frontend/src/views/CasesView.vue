<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { messageFor } from '../api/errorMessages.js';
import type { CaseView, ErrorCode } from '../api/types.js';
import CaseCard from '../components/CaseCard.vue';
import PaperCard from '../components/common/PaperCard.vue';

const router = useRouter();

const cases = ref<CaseView[] | null>(null);
const loadError = ref<ErrorCode | null>(null);
const startError = ref<ErrorCode | null>(null);
const startingId = ref<string | null>(null);

// Error messages come from the code, never from the API's "message" (API-051).
function codeOf(error: unknown): ErrorCode {
  return error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
}

async function load(): Promise<void> {
  loadError.value = null;
  try {
    cases.value = await api.listCases();
  } catch (error) {
    loadError.value = codeOf(error);
  }
}

async function start(caseId: string): Promise<void> {
  if (startingId.value !== null) return;
  startingId.value = caseId;
  startError.value = null;
  try {
    const game = await api.startGame(caseId);
    await router.push({ name: 'game', params: { gameId: game.id } });
  } catch (error) {
    startError.value = codeOf(error);
  } finally {
    startingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <section class="mx-auto flex max-w-3xl flex-col gap-6">
    <h1 class="text-2xl font-bold text-cream">Cases</h1>

    <!-- Errors go on paper: text-stamp is unreadable on the dark desk. -->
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

    <p v-else-if="cases === null" class="text-cream">Loading the cases…</p>

    <p v-else-if="cases.length === 0" class="text-cream">
      There is no case to play yet.
    </p>

    <ul v-else class="flex flex-col gap-6">
      <li v-for="item in cases" :key="item.id">
        <CaseCard
          :case-view="item"
          :starting="startingId === item.id"
          :busy="startingId !== null"
          @start="start"
        />
      </li>
    </ul>
  </section>
</template>