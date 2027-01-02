<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <!-- At the bottom of a page, on the desk. The slot is for a short sentence before the link. -->
  <footer class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
    <slot />
    <RouterLink
      to="/legal"
      class="underline hover:text-kraft pointer-coarse:py-3"
    >
      Legal information and privacy
    </RouterLink>
  </footer>
</template>
