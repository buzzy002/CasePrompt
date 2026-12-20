<script setup lang="ts">
import { messageFor } from '../../api/errorMessages.js';
import type { ErrorCode } from '../../api/types.js';
import PaperCard from './PaperCard.vue';

defineProps<{
  // The text is chosen from the code, never from the API's "message" (API-051).
  code: ErrorCode;
}>();
</script>

<template>
  <!-- On paper: text-stamp is unreadable on the dark desk (DESIGN.md, section 2). -->
  <PaperCard :has-paperclip="false">
    <p role="alert" class="text-sm font-bold text-stamp">
      {{ messageFor(code) }}
      <!-- Optional follow-up, such as a link to the plans. -->
      <slot />
    </p>
  </PaperCard>
</template>
