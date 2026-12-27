<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode, PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import PlanCard from '../components/PlanCard.vue';

const auth = useAuthStore();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const loadError = ref<ErrorCode | null>(null);

onMounted(async () => {
  try {
    plans.value = await api.plans();
  } catch (error) {
    loadError.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-10">
    <PaperCard class="flex flex-col gap-4">
      <h1 class="text-2xl font-bold">Solve the case. Then prove it.</h1>
      <p>
        You investigate a crime scene by typing what you do. A game master
        answers and tells you what happens.
      </p>
      <p>
        Then you go to court and argue your case with the evidence you found.
        What you missed, you cannot use.
      </p>
      <div class="flex flex-wrap gap-3 pt-2">
        <BaseButton v-if="auth.isLoggedIn" to="/cases">View cases</BaseButton>
        <template v-else>
          <BaseButton to="/register">Sign up</BaseButton>
          <BaseButton to="/login" variant="kraft">Login</BaseButton>
        </template>
      </div>
    </PaperCard>

    <section class="flex flex-col gap-6">
      <h2 class="text-lg font-bold">Plans</h2>

      <p v-if="loading" class="text-sm">Loading…</p>

      <ErrorCard v-else-if="loadError" :code="loadError" />

      <div v-else class="grid gap-8 sm:grid-cols-2">
        <PlanCard v-for="plan in plans" :key="plan.plan" :plan="plan" />
      </div>

      <p class="text-sm">This is a school project: no payment is taken.</p>
    </section>

    <p class="text-sm">
      <RouterLink to="/legal" class="underline hover:text-kraft">
        Legal information and privacy
      </RouterLink>
    </p>
  </div>
</template>