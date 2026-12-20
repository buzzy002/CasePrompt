<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { formErrorsFor, type FormErrors } from '../api/formErrors.js';
import BaseButton from '../components/common/BaseButton.vue';
import BaseInput from '../components/common/BaseInput.vue';
import PaperCard from '../components/common/PaperCard.vue';
import { useAuthStore } from '../stores/auth.js';
import { safeRedirect } from '../router/redirect.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const email = ref('');
const password = ref('');
const sending = ref(false);

const FIELDS = ['email', 'password'] as const;
const errors = ref<FormErrors<(typeof FIELDS)[number]> | null>(null);
const formError = computed(() => errors.value?.message ?? null);
const emailErrors = computed(() => errors.value?.fields.email ?? []);
const passwordErrors = computed(() => errors.value?.fields.password ?? []);

// Passwords are never trimmed (section 0): only the email is checked trimmed.
// The length rule (8 to 128) is checked by the API (API-020), shown here as a hint.
const canSubmit = computed(
  () => email.value.trim() !== '' && password.value !== '' && !sending.value,
);

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return;
  }
  sending.value = true;
  errors.value = null;
  try {
    await auth.register(email.value, password.value);
    await router.push(safeRedirect(route.query.redirect));
  } catch (error) {
    // API-051: the text comes from the code; API-011: details under their field.
    errors.value = formErrorsFor(error, FIELDS);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto mt-8 w-full max-w-md">
    <PaperCard>
      <h1 class="mb-6 text-xl font-bold text-noir">Sign up</h1>

      <form
        class="flex flex-col gap-5 text-noir"
        novalidate
        @submit.prevent="submit"
      >
        <div class="flex flex-col gap-1">
          <BaseInput
            v-model="email"
            label="Email"
            type="email"
            autocomplete="email"
            name="email"
            :invalid="emailErrors.length > 0"
            :disabled="sending"
          />
          <p
            v-for="message in emailErrors"
            :key="message"
            class="text-xs text-stamp"
          >
            {{ message }}
          </p>
        </div>

        <div class="flex flex-col gap-1">
          <BaseInput
            v-model="password"
            label="Password"
            type="password"
            autocomplete="new-password"
            name="password"
            :invalid="passwordErrors.length > 0"
            :disabled="sending"
          />
          <!-- The hint is hidden while an error says the same thing. -->
          <p v-if="passwordErrors.length === 0" class="text-xs">
            8 to 128 characters
          </p>
          <p
            v-for="message in passwordErrors"
            :key="message"
            class="text-xs text-stamp"
          >
            {{ message }}
          </p>
        </div>

        <div v-if="formError" role="alert" class="text-sm font-bold text-stamp">
          <p>{{ formError }}</p>
        </div>

        <BaseButton type="submit" :disabled="!canSubmit">
          {{ sending ? 'Creating your account…' : 'Sign up' }}
        </BaseButton>
      </form>

      <p class="mt-6 text-xs text-noir">
        By signing up, you agree to how your data is used, as explained on the
        <RouterLink to="/legal" class="font-bold underline"
          >legal page</RouterLink
        >.
      </p>
      <p class="mt-2 text-xs text-noir">
        Already have an account?
        <RouterLink
          :to="{ name: 'login', query: route.query }"
          class="font-bold underline"
        >
          Login
        </RouterLink>
      </p>
    </PaperCard>
  </div>
</template>
