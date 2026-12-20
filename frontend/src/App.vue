<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth';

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
  <!-- flex-wrap and gaps: on a small screen the links go to a new line instead of being
       squeezed, so "Logout" always stays visible (DESIGN.md, section 8).
       justify-center centres each line on a small screen; from 640 px the logo goes left
       and the links right (sm:justify-between). -->
  <header
    class="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 bg-noir px-6 py-4 font-mono text-cream sm:justify-between"
  >
    <RouterLink to="/" class="text-lg font-bold tracking-wide">
      CasePrompt
    </RouterLink>
    <nav
      class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-bold"
    >
      <RouterLink to="/cases" class="hover:text-kraft">Cases</RouterLink>
      <RouterLink v-if="auth.isLoggedIn" to="/games" class="hover:text-kraft">
        My games
      </RouterLink>
      <RouterLink to="/plans" class="hover:text-kraft">Plans</RouterLink>
      <template v-if="auth.isLoggedIn">
        <span v-if="auth.user" class="break-all font-normal">{{
          auth.user.email
        }}</span>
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