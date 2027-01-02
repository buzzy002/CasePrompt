<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { ErrorCode, TurnResult } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import BaseButton from '../common/BaseButton.vue';
import PaperCard from '../common/PaperCard.vue';

const props = defineProps<{
  gameId: string;
  // GameView.playerTextMax, never hard-coded (API-057).
  maxLength: number;
  mode: 'investigation' | 'resolution';
}>();

const emit = defineEmits<{
  (e: 'result', result: TurnResult): void;
  (e: 'error', code: ErrorCode): void;
}>();

const auth = useAuthStore();
const id = useId();

const text = ref('');
const pending = ref(false);
const errorCode = ref<ErrorCode | null>(null);

// Code points after trimming (section 0, ENG-021), not text.length.
const length = computed(() => [...text.value.trim()].length);
const tooLong = computed(() => length.value > props.maxLength);
const canSend = computed(
  () => length.value > 0 && !tooLong.value && !pending.value,
);

async function send(): Promise<void> {
  if (!canSend.value) return;
  pending.value = true;
  errorCode.value = null;
  try {
    const played = text.value.trim();
    const result =
      props.mode === 'investigation'
        ? await api.investigationTurn(props.gameId, played)
        : await api.resolutionTurn(props.gameId, played);
    text.value = '';
    emit('result', result);
  } catch (error) {
    // The typed text is left as it is (API-050).
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    errorCode.value = errorCodeOf(error);
    emit('error', errorCode.value);
  } finally {
    pending.value = false;
  }
}

// Enter sends, Shift+Enter starts a new line. A touch keyboard has no Shift+Enter: there,
// Enter starts a new line and the Send button sends. Ctrl or Cmd+Enter always sends. While
// an input method is composing a character, Enter only confirms it.
function onEnter(event: KeyboardEvent): void {
  if (event.shiftKey || event.isComposing) return;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && !event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  void send();
}
</script>

<template>
  <PaperCard compact :has-paperclip="false">
    <form class="flex flex-col gap-2" @submit.prevent="send">
      <!-- Chosen from the code, never the API's "message" (API-051). -->
      <p v-if="errorCode" role="alert" class="m-0 text-sm font-bold text-stamp">
        {{ messageFor(errorCode) }}
      </p>

      <label :for="id" class="text-xs font-bold">
        {{ mode === 'investigation' ? 'What do you do?' : 'Make your case.' }}
      </label>
      <!-- No native maxlength: it counts UTF-16 units. Read-only while the turn is played, so
           that nothing typed meanwhile is lost when the field is cleared. -->
      <!-- One line, then it grows with the text: the invisible copy under the field gives
           its height to the grid cell they share. 16 px on touch screens: below that,
           Safari on iPhone zooms in on focus. -->
      <div
        class="grid text-sm pointer-coarse:min-h-11 pointer-coarse:text-base"
      >
        <div
          class="invisible col-start-1 row-start-1 max-h-32 overflow-hidden border-b-2 p-2 break-words whitespace-pre-wrap"
          aria-hidden="true"
        >
          {{ text + ' ' }}
        </div>
        <textarea
          :id="id"
          v-model="text"
          rows="1"
          :readonly="pending"
          :aria-invalid="tooLong || undefined"
          :aria-describedby="`${id}-counter`"
          class="col-start-1 row-start-1 w-full resize-none border-b-2 bg-transparent p-2 [scrollbar-width:thin] outline-none transition-colors duration-150 focus:border-stamp read-only:opacity-50"
          :class="tooLong ? 'border-stamp' : 'border-noir'"
          @keydown.enter="onEnter"
        ></textarea>
      </div>

      <div class="flex items-center gap-4">
        <span
          :id="`${id}-counter`"
          data-test="length"
          class="shrink-0 text-xs"
          :class="{ 'font-bold text-stamp': tooLong }"
        >
          {{ length }} / {{ maxLength }}
        </span>
        <p role="status" class="m-0 min-w-0 grow text-right text-xs">
          {{ pending ? 'The game master is answering…' : '' }}
        </p>
        <BaseButton type="submit" :disabled="!canSend">Send</BaseButton>
      </div>
    </form>
  </PaperCard>
</template>
