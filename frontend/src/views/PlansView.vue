<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode, PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import LegalFooter from '../components/LegalFooter.vue';
import PlanCard from '../components/PlanCard.vue';

const auth = useAuthStore();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const loadError = ref<ErrorCode | null>(null);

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
    loadError.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-8">
    <h1 class="text-2xl font-bold">Plans</h1>

    <p v-if="loading" class="text-sm">Loading…</p>

    <ErrorCard v-else-if="loadError" :code="loadError" />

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

    <LegalFooter>
      <p>This is a school project: no payment is taken.</p>
    </LegalFooter>
  </div>
</template>
