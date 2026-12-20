<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { CaseView, ErrorCode } from '../api/types.js';
import CaseCard from '../components/CaseCard.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import { useStartGame } from '../composables/useStartGame.js';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const { startError, startingKey, startGame } = useStartGame();

const cases = ref<CaseView[] | null>(null);
const loadError = ref<ErrorCode | null>(null);

async function load(): Promise<void> {
  loadError.value = null;
  try {
    // Active cases only (CASE-037), as the API sends them.
    cases.value = await api.listCases();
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
    <h1 class="text-2xl font-bold text-cream">Cases</h1>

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

    <p v-else-if="cases === null" class="text-cream">Loading the cases…</p>

    <p v-else-if="cases.length === 0" class="text-cream">
      There is no case to play yet.
    </p>

    <ul v-else class="flex flex-col gap-6">
      <li v-for="item in cases" :key="item.id">
        <CaseCard
          :case-view="item"
          :starting="startingKey === item.id"
          :busy="startingKey !== null"
          @start="startGame"
        />
      </li>
    </ul>
  </section>
</template>
