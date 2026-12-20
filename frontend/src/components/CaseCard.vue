<script setup lang="ts">
import { computed } from 'vue';
import { api } from '../api/index.js';
import type { CaseView } from '../api/types.js';
import BaseButton from './common/BaseButton.vue';
import PaperCard from './common/PaperCard.vue';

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

// "1 turn", "15 turns": a case may have a limit of 1 (2.3).
const turnsLabel = computed(() =>
  props.caseView.actionLimit === 1
    ? '1 turn'
    : `${props.caseView.actionLimit} turns`,
);

const sideLabel = computed(() =>
  props.caseView.side === 'DEFENCE' ? 'Defence' : 'Prosecution',
);
</script>

<template>
  <PaperCard>
    <div class="flex flex-col gap-6 sm:flex-row">
      <!-- The player sees the scene only through its image, title and intro (ENG-063).
           Thumbnail next to the title: empty alt (DESIGN.md, section 9). -->
      <img
        :src="api.imageUrl(caseView.sceneImage)"
        alt=""
        class="h-40 w-full object-cover sm:h-auto sm:w-48"
      />
      <div class="flex flex-1 flex-col gap-3 text-noir">
        <h2 class="text-lg font-bold">{{ caseView.title }}</h2>
        <!-- actionLimit counts every turn, with or without an action (ENG-052). -->
        <p class="text-sm font-bold">{{ sideLabel }} · {{ turnsLabel }}</p>
        <p class="text-sm">{{ caseView.intro }}</p>
        <!-- Full width on a small screen, like the buttons of the games page. -->
        <div class="mt-auto flex flex-col sm:flex-row">
          <BaseButton :disabled="busy" @click="emit('start', caseView.id)">
            {{ starting ? 'Starting…' : 'Start' }}
          </BaseButton>
        </div>
      </div>
    </div>
  </PaperCard>
</template>
