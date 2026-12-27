<script setup lang="ts">
import { nextTick, onMounted, ref, useId } from 'vue';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { AiFailureKind, ErrorCode } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import ErrorCard from '../common/ErrorCard.vue';
import PaperCard from '../common/PaperCard.vue';

const auth = useAuthStore();
const id = useId();

const OPTIONS: { kind: AiFailureKind | null; label: string }[] = [
  { kind: null, label: 'Off' },
  { kind: 'TIMEOUT', label: 'Timeout' },
  { kind: 'UNAVAILABLE', label: 'Unavailable' },
  { kind: 'CREDIT_EXHAUSTED', label: 'Credit exhausted' },
  { kind: 'UNUSABLE', label: 'Unusable answer' },
];

// Nothing is shown as chosen before the API has said which failure is on.
const loaded = ref(false);
const loadError = ref<ErrorCode | null>(null);

const selected = ref<AiFailureKind | null>(null);
const saving = ref(false);
const saveError = ref<ErrorCode | null>(null);

function showCurrent(): void {
  selected.value = auth.user?.simulatedFailure ?? null;
}

// API-031: read again from me(), since it may have been changed in another tab.
async function load(): Promise<void> {
  try {
    await auth.fetchMe();
    showCurrent();
    loaded.value = true;
  } catch (error) {
    // The store already sends an expired session back to the login page (API-002).
    loadError.value = errorCodeOf(error);
  }
}

async function change(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  saving.value = true;
  saveError.value = null;
  try {
    const { kind } = await api.setSimulatedFailure(selected.value);
    if (auth.user) auth.user.simulatedFailure = kind;
  } catch (error) {
    auth.handleApiError(error);
    saveError.value = errorCodeOf(error);
  } finally {
    // What the API holds, not what was picked: after a failure, the old value again.
    showCurrent();
    saving.value = false;
  }
  // A field loses the keyboard focus when it is disabled: give it back.
  await nextTick();
  if (document.activeElement === document.body) input.focus();
}

onMounted(load);
</script>

<template>
  <ErrorCard v-if="loadError" :code="loadError" />

  <PaperCard v-else compact :has-paperclip="false">
    <h2 :id="`${id}-title`" class="m-0 mb-4 text-lg font-bold">
      Simulated failure
    </h2>

    <p v-if="!loaded" class="m-0 text-sm">Loading…</p>

    <template v-else>
      <fieldset
        :disabled="saving"
        :aria-labelledby="`${id}-title`"
        :aria-describedby="`${id}-help`"
        class="m-0 flex flex-col gap-2 border-none p-0 text-sm disabled:opacity-50"
      >
        <label
          v-for="option in OPTIONS"
          :key="option.label"
          class="flex cursor-pointer items-center gap-2"
          :class="{ 'font-bold': selected === option.kind }"
        >
          <input
            v-model="selected"
            type="radio"
            :name="`${id}-kind`"
            :value="option.kind"
            class="cursor-pointer accent-noir"
            @change="change"
          />
          {{ option.label }}
        </label>
      </fieldset>

      <!-- Chosen from the code, never the API's "message" (API-051). -->
      <p
        v-if="saveError"
        role="alert"
        class="m-0 mt-4 text-sm font-bold text-stamp"
      >
        {{ messageFor(saveError) }}
      </p>

      <!-- AI-063: never other players' games. -->
      <p :id="`${id}-help`" class="m-0 mt-4 text-xs">
        Applies only to your own games, for demos.
      </p>
    </template>
  </PaperCard>
</template>
