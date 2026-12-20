<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth.js';

const auth = useAuthStore();
const router = useRouter();

// After a page reload the token is stored but the user is not loaded: fetch it for the header.
onMounted(async () => {
  await router.isReady();
  if (auth.isLoggedIn && auth.user === null) {
    try {
      await auth.fetchMe();
    } catch {
      // UNAUTHENTICATED is handled by the store; another error only leaves the email out.
    }
  }
});

async function logout(): Promise<void> {
  auth.logout();
  await router.push('/');
}
</script>

<template>
  <header
    class="flex items-center justify-between bg-noir px-6 py-4 font-mono text-cream"
  >
    <RouterLink to="/" class="text-lg font-bold tracking-wide">
      CasePrompt
    </RouterLink>
    <nav class="flex items-center gap-6 text-sm font-bold">
      <RouterLink to="/cases" class="hover:text-kraft">Cases</RouterLink>
      <RouterLink to="/plans" class="hover:text-kraft">Plans</RouterLink>
      <template v-if="auth.isLoggedIn">
        <span v-if="auth.user" class="font-normal">{{ auth.user.email }}</span>
        <button
          type="button"
          class="cursor-pointer font-bold hover:text-kraft"
          @click="logout"
        >
          Logout
        </button>
      </template>
      <template v-else>
        <RouterLink to="/login" class="hover:text-kraft">Login</RouterLink>
        <RouterLink to="/register" class="hover:text-kraft">Sign up</RouterLink>
      </template>
    </nav>
  </header>
  <main class="p-6 font-mono text-cream">
    <RouterView />
  </main>
</template>