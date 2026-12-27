<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { messageFor } from '../api/errorMessages.js';
import type { PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import PaperCard from '../components/common/PaperCard.vue';
import PlanCard from '../components/PlanCard.vue';

const auth = useAuthStore();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const errorText = ref('');

onMounted(async () => {
  // The page is public: an expired session does not send the visitor to /login,
  // and a failure here only hides the "Current plan" mark.
  const userLoaded = auth.isLoggedIn
    ? auth.fetchMe(false).catch(() => undefined)
    : Promise.resolve();

  try {
    const [list] = await Promise.all([api.plans(), userLoaded]);
    plans.value = list;
  } catch (error) {
    errorText.value = messageFor(
      error instanceof ApiError ? error.code : 'INTERNAL_ERROR',
    );
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-8">
    <h1 class="text-2xl font-bold">Plans</h1>

    <p v-if="loading" class="text-sm">Loading…</p>

    <PaperCard v-else-if="errorText">
      <p role="alert" class="text-sm font-bold text-stamp">{{ errorText }}</p>
    </PaperCard>

    <div v-else class="grid gap-8 sm:grid-cols-2">
      <PlanCard v-for="plan in plans" :key="plan.plan" :plan="plan">
        <p v-if="auth.user?.plan === plan.plan" class="text-sm font-bold">
          Current plan
        </p>
        <BaseButton v-else-if="plan.plan === 'PREMIUM'" to="/checkout">
          Upgrade
        </BaseButton>
      </PlanCard>
    </div>
  </div>
</template>