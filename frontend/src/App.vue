<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <header
    class="flex items-center justify-between bg-noir px-6 py-4 font-mono text-cream"
  >
    <RouterLink to="/" class="text-lg font-bold tracking-wide">
      CasePrompt
    </RouterLink>
    <nav class="flex gap-6 text-sm font-bold">
      <RouterLink to="/cases" class="hover:text-kraft">Cases</RouterLink>
      <RouterLink to="/plans" class="hover:text-kraft">Plans</RouterLink>
    </nav>
  </header>
  <main class="p-6 font-mono text-cream">
    <RouterView />
  </main>
</template>