<script setup lang="ts">
import type { PlanView } from '../api/types.js';
import PaperCard from './common/PaperCard.vue';

defineProps<{
  plan: PlanView;
}>();
</script>

<template>
  <PaperCard class="flex h-full flex-col gap-3">
    <h2 class="text-lg font-bold">{{ plan.name }}</h2>
    <p class="text-sm">{{ plan.gamesPerMonth }} games per month</p>
    <p class="text-2xl font-bold">{{ plan.price }} {{ plan.currency }}</p>
    <div class="mt-auto pt-3">
      <slot />
    </div>
  </PaperCard>
</template>
