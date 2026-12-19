<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ApiError } from '../api/client';
import { messageFor } from '../api/errorMessages';
import type { ErrorCode } from '../api/types';
import BaseButton from '../components/common/BaseButton.vue';
import BaseInput from '../components/common/BaseInput.vue';
import PaperCard from '../components/common/PaperCard.vue';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const email = ref('');
const password = ref('');
const sending = ref(false);

const formError = ref<string | null>(null);
const emailErrors = ref<string[]>([]);
const passwordErrors = ref<string[]>([]);
const otherErrors = ref<string[]>([]);

// Passwords are never trimmed (section 0): only the email is checked trimmed.
const canSubmit = computed(
  () => email.value.trim() !== '' && password.value !== '' && !sending.value,
);

// Only an internal path is accepted, so the player is never sent to another site.
function afterLoginPath(): string {
  const redirect = route.query.redirect;
  if (
    typeof redirect === 'string' &&
    redirect.startsWith('/') &&
    !redirect.startsWith('//') &&
    !redirect.startsWith('/\\')
  ) {
    return redirect;
  }
  return '/cases';
}

function clearErrors(): void {
  formError.value = null;
  emailErrors.value = [];
  passwordErrors.value = [];
  otherErrors.value = [];
}

// The text shown comes from the code (API-051). Only the "details" of a validation error
// are shown as sent, each under its own field (API-003).
function showError(error: unknown): void {
  const code: ErrorCode = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
  formError.value = messageFor(code);
  if (error instanceof ApiError && error.code === 'VALIDATION_FAILED') {
    for (const detail of error.details ?? []) {
      if (detail.path === 'email') {
        emailErrors.value.push(detail.message);
      } else if (detail.path === 'password') {
        passwordErrors.value.push(detail.message);
      } else {
        otherErrors.value.push(detail.message);
      }
    }
  }
}

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return;
  }
  sending.value = true;
  clearErrors();
  try {
    await auth.login(email.value, password.value);
    await router.push(afterLoginPath());
  } catch (error) {
    showError(error);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto mt-8 w-full max-w-md">
    <PaperCard>
      <h1 class="mb-6 text-xl font-bold text-noir">Login</h1>

      <form class="flex flex-col gap-5 text-noir" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <BaseInput
            v-model="email"
            label="Email"
            type="email"
            autocomplete="email"
            name="email"
            :disabled="sending"
          />
          <p v-for="message in emailErrors" :key="message" class="text-xs text-stamp">
            {{ message }}
          </p>
        </div>

        <div class="flex flex-col gap-1">
          <BaseInput
            v-model="password"
            label="Password"
            type="password"
            autocomplete="current-password"
            name="password"
            :disabled="sending"
          />
          <p v-for="message in passwordErrors" :key="message" class="text-xs text-stamp">
            {{ message }}
          </p>
        </div>

        <div v-if="formError" role="alert" class="text-sm font-bold text-stamp">
          <p>{{ formError }}</p>
          <p v-for="message in otherErrors" :key="message" class="font-normal">
            {{ message }}
          </p>
        </div>

        <BaseButton type="submit" :disabled="!canSubmit">
          {{ sending ? 'Logging in…' : 'Login' }}
        </BaseButton>
      </form>

      <p class="mt-6 text-xs text-noir">
        No account yet?
        <RouterLink
          :to="{ name: 'register', query: route.query }"
          class="font-bold underline"
        >
          Sign up
        </RouterLink>
      </p>
    </PaperCard>
  </div>
</template>