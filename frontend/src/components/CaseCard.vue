<script setup lang="ts">
import { computed } from 'vue';
import { api } from '../api/index.js';
import type { CaseView } from '../api/types.js';
import BaseButton from '../components/common/BaseButton.vue';
import PaperCard from '../components/common/PaperCard.vue';

const props = defineProps<{
  // The case to show (CaseView, SPEC 5.3).
  caseView: CaseView;
  // True while this card's game is being created.
  starting: boolean;
  // True while any game is being created: every Start button is disabled.
  busy: boolean;
}>();

const emit = defineEmits<{
  (e: 'start', caseId: string): void;
}>();

const sideLabel = computed(() =>
  props.caseView.side === 'DEFENCE' ? 'Defence' : 'Prosecution',
);
</script>

<template>
  <PaperCard>
    <div class="flex flex-col gap-6 sm:flex-row">
      <!-- Decorative: the title right next to it already names the case. -->
      <img
        :src="api.imageUrl(caseView.sceneImage)"
        alt=""
        class="h-40 w-full object-cover sm:h-auto sm:w-48"
      />
      <div class="flex flex-1 flex-col gap-3 text-noir">
        <h2 class="text-lg font-bold">{{ caseView.title }}</h2>
        <p class="text-sm font-bold">
          {{ sideLabel }} · {{ caseView.actionLimit }} actions
        </p>
        <p class="text-sm">{{ caseView.intro }}</p>
        <div class="mt-auto">
          <BaseButton :disabled="busy" @click="emit('start', caseView.id)">
            {{ starting ? 'Starting…' : 'Start' }}
          </BaseButton>
        </div>
      </div>
    </div>
  </PaperCard>
</template>