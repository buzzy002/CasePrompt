<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf, messageFor } from '../api/errorMessages.js';
import type { ErrorCode, PlanView } from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import BaseInput from '../components/common/BaseInput.vue';
import PaperCard from '../components/common/PaperCard.vue';
import LegalFooter from '../components/LegalFooter.vue';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const router = useRouter();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const loadError = ref<ErrorCode | null>(null);

const password = ref('');
const confirming = ref(false);
const deleting = ref(false);
const deleteError = ref<ErrorCode | null>(null);
const question = useTemplateRef<HTMLParagraphElement>('question');

// The name comes from GET /api/plans: the enum value is never shown (API-055).
const planName = computed(
  () => plans.value.find((p) => p.plan === auth.user?.plan)?.name ?? null,
);

onMounted(async () => {
  try {
    // fetchMe first: an expired session then sends the player to /login.
    await auth.fetchMe();
    plans.value = await api.plans();
  } catch (error) {
    loadError.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
});

// First step: ask for confirmation in place, nothing is sent yet.
async function askConfirmation(): Promise<void> {
  if (password.value === '' || deleting.value) return;
  deleteError.value = null;
  confirming.value = true;
  await nextTick();
  question.value?.focus();
}

async function deleteAccount(): Promise<void> {
  if (deleting.value) return;
  deleting.value = true;
  try {
    // Passwords are sent as typed, never trimmed (section 0).
    await api.deleteMe(password.value);
  } catch (error) {
    deleteError.value = errorCodeOf(error);
    confirming.value = false;
    deleting.value = false;
    // Only acts on UNAUTHENTICATED: a wrong password keeps the player here.
    auth.handleApiError(error);
    return;
  }
  auth.logout();
  await router.push('/');
}
</script>

<template>
  <div
    class="mx-auto flex w-full max-w-xl flex-col gap-10 font-mono md:max-w-4xl md:gap-6"
  >
    <h1 class="text-2xl font-bold">Profile</h1>

    <!-- Side by side from md up, so that the page fits in a low window without scrolling. -->
    <div class="grid gap-10 md:grid-cols-2 md:gap-8">
      <PaperCard compact class="max-md:p-8 md:p-6">
        <p v-if="loading">Loading…</p>
        <div v-else class="flex flex-col gap-4">
          <p v-if="loadError" role="alert" class="text-sm font-bold text-stamp">
            {{ messageFor(loadError) }}
          </p>
          <dl v-if="auth.user" class="flex flex-col gap-3">
            <div>
              <dt class="text-xs font-bold">Email</dt>
              <dd class="break-all">{{ auth.user.email }}</dd>
            </div>
            <div v-if="planName">
              <dt class="text-xs font-bold">Plan</dt>
              <dd>{{ planName }}</dd>
            </div>
          </dl>
          <RouterLink
            to="/plans"
            class="text-sm font-bold underline pointer-coarse:py-3"
          >
            See the plans
          </RouterLink>
        </div>
      </PaperCard>

      <PaperCard :has-paperclip="false" compact class="max-md:p-8 md:p-6">
        <form class="flex flex-col gap-4" @submit.prevent="askConfirmation">
          <h2 class="text-lg font-bold text-stamp">Delete my account</h2>
          <p class="text-sm">
            Your account, your games and the texts you typed are deleted at
            once. This cannot be undone.
          </p>
          <BaseInput
            v-model="password"
            label="Password"
            type="password"
            autocomplete="current-password"
            :disabled="confirming"
            :invalid="deleteError === 'INVALID_CREDENTIALS'"
          />
          <p
            v-if="deleteError"
            role="alert"
            class="text-sm font-bold text-stamp"
          >
            {{ messageFor(deleteError) }}
          </p>

          <div v-if="confirming" class="flex flex-col gap-3">
            <p ref="question" tabindex="-1" class="text-sm font-bold">
              Delete your account for good?
            </p>
            <div class="flex flex-wrap gap-3">
              <BaseButton
                variant="danger"
                :disabled="deleting"
                @click="deleteAccount"
              >
                {{ deleting ? 'Deleting…' : 'Yes, delete it' }}
              </BaseButton>
              <BaseButton
                variant="kraft"
                :disabled="deleting"
                @click="confirming = false"
              >
                Keep my account
              </BaseButton>
            </div>
          </div>
          <BaseButton
            v-else
            type="submit"
            variant="danger"
            class="self-start"
            :disabled="password === ''"
          >
            Delete my account
          </BaseButton>
        </form>
      </PaperCard>
    </div>

    <LegalFooter />
  </div>
</template>
