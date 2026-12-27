<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { ErrorCode, GameView } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import BaseButton from '../common/BaseButton.vue';
import PaperCard from '../common/PaperCard.vue';

const props = defineProps<{
  gameId: string;
}>();

const emit = defineEmits<{
  (e: 'trial', game: GameView): void;
  (e: 'error', code: ErrorCode): void;
}>();

const auth = useAuthStore();

const confirming = ref(false);
const pending = ref(false);
const errorCode = ref<ErrorCode | null>(null);

const idle = useTemplateRef<HTMLElement>('idle');
const question = useTemplateRef<HTMLElement>('question');

// The focus follows the swap, for keyboard and screen reader users.
async function ask(): Promise<void> {
  confirming.value = true;
  await nextTick();
  question.value?.focus();
}

async function cancel(): Promise<void> {
  if (pending.value) return;
  confirming.value = false;
  errorCode.value = null;
  await nextTick();
  idle.value?.querySelector('button')?.focus();
}

async function confirm(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  errorCode.value = null;
  try {
    emit('trial', await api.goToTrial(props.gameId));
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    errorCode.value = errorCodeOf(error);
    emit('error', errorCode.value);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div v-if="!confirming" ref="idle" class="flex justify-end">
    <BaseButton variant="kraft" @click="ask">Go to trial</BaseButton>
  </div>

  <!-- API-054: confirmed in place, no modal window (DESIGN.md, section 5). -->
  <PaperCard v-else compact :has-paperclip="false" @keydown.esc="cancel">
    <!-- Chosen from the code, never the API's "message" (API-051). -->
    <p
      v-if="errorCode"
      role="alert"
      class="mt-0 mb-2 text-sm font-bold text-stamp"
    >
      {{ messageFor(errorCode) }}
    </p>
    <p ref="question" tabindex="-1" class="mt-0 mb-3 text-sm font-bold">
      Go to trial now? You cannot come back to the investigation.
    </p>
    <div class="flex flex-wrap justify-end gap-3">
      <BaseButton variant="kraft" :disabled="pending" @click="cancel">
        Keep investigating
      </BaseButton>
      <BaseButton variant="danger" :disabled="pending" @click="confirm">
        {{ pending ? 'Going to trial…' : 'Go to trial' }}
      </BaseButton>
    </div>
  </PaperCard>
</template>
