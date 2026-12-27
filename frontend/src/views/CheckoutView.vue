<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf, messageFor } from '../api/errorMessages.js';
import type { CheckoutQuote, ErrorCode, PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import BaseInput from '../components/common/BaseInput.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';

const auth = useAuthStore();
const router = useRouter();

const plan = ref<PlanView | null>(null);
const loading = ref(true);
const pending = ref(false);
const code = ref('');
const quote = ref<CheckoutQuote | null>(null);
const errorCode = ref<ErrorCode | null>(null);

const canConfirm = computed(
  () => quote.value?.total === '0.00' && !pending.value,
);

// A quote is only valid for the code it was asked for.
watch(code, () => {
  quote.value = null;
  errorCode.value = null;
});

function showError(error: unknown): void {
  errorCode.value = errorCodeOf(error);
  // Expired session: back to /login.
  auth.handleApiError(error);
}

onMounted(async () => {
  try {
    const plans = await api.plans();
    plan.value = plans.find((item) => item.plan === 'PREMIUM') ?? null;
    if (plan.value === null) {
      errorCode.value = 'INTERNAL_ERROR';
    }
  } catch (error) {
    showError(error);
  } finally {
    loading.value = false;
  }
});

async function apply(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  errorCode.value = null;
  quote.value = null;
  try {
    quote.value = await api.checkoutDiscount('PREMIUM', code.value);
  } catch (error) {
    showError(error);
  } finally {
    pending.value = false;
  }
}

async function confirm(): Promise<void> {
  if (!canConfirm.value) return;
  pending.value = true;
  errorCode.value = null;
  try {
    auth.user = await api.checkout('PREMIUM', code.value);
    await router.push('/plans');
  } catch (error) {
    showError(error);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-8">
    <h1 class="text-2xl font-bold">Checkout</h1>

    <p v-if="loading" class="text-sm">Loading…</p>

    <ErrorCard
      v-else-if="plan === null"
      :code="errorCode ?? 'INTERNAL_ERROR'"
    />

    <PaperCard v-else class="flex flex-col gap-6">
      <div class="flex justify-between gap-4">
        <h2 class="text-lg font-bold">{{ plan.name }}</h2>
        <p class="text-lg">{{ plan.price }} {{ plan.currency }}</p>
      </div>

      <form class="flex items-end gap-3" @submit.prevent="apply">
        <!-- min-w-0: the field shrinks on a small screen, instead of pushing "Apply" out of
             the card. -->
        <div class="min-w-0 grow">
          <BaseInput
            v-model="code"
            label="Discount code"
            autocomplete="off"
            :disabled="pending"
            :invalid="errorCode !== null"
          />
        </div>
        <BaseButton type="submit" variant="kraft" :disabled="pending">
          Apply
        </BaseButton>
      </form>

      <p v-if="errorCode" role="alert" class="text-sm font-bold text-stamp">
        {{ messageFor(errorCode) }}
      </p>

      <p class="flex justify-between gap-4 font-bold" aria-live="polite">
        <span>Total</span>
        <span>
          {{ quote?.total ?? plan.price }}
          {{ quote?.currency ?? plan.currency }}
        </span>
      </p>

      <p class="text-sm">This is a school project: no payment is taken.</p>

      <BaseButton :disabled="!canConfirm" @click="confirm">Confirm</BaseButton>
    </PaperCard>
  </div>
</template>
