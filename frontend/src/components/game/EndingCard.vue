<script setup lang="ts">
import { useRouter } from 'vue-router';
import type { EndingView } from '../../api/types.js';
import BaseButton from '../common/BaseButton.vue';
import PaperCard from '../common/PaperCard.vue';
import { OUTCOME_CLASSES, OUTCOME_LABELS } from './outcomes.js';

defineProps<{
  ending: EndingView;
  // A new game is being created.
  starting: boolean;
}>();

const emit = defineEmits<{
  (e: 'replay'): void;
}>();

const router = useRouter();
</script>

<template>
  <PaperCard compact class="flex flex-col">
    <h2
      class="mt-0 mb-2 shrink-0 text-xl font-bold"
      :class="OUTCOME_CLASSES[ending.outcome]"
    >
      {{ OUTCOME_LABELS[ending.outcome] }}
    </h2>
    <p class="m-0 min-h-0 overflow-y-auto whitespace-pre-line">
      {{ ending.text }}
    </p>
    <div class="mt-4 flex shrink-0 flex-wrap gap-3">
      <BaseButton :disabled="starting" @click="emit('replay')">
        {{ starting ? 'Starting…' : 'Play again' }}
      </BaseButton>
      <BaseButton variant="kraft" @click="router.push({ name: 'games' })">
        My games
      </BaseButton>
    </div>
  </PaperCard>
</template>
