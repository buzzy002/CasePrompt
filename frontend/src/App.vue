<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth.js';

const auth = useAuthStore();
const route = useRoute();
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
  <!-- On a small screen the menu wraps under the logo instead of squeezing it. -->
  <header
    class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-noir px-6 py-4 font-mono text-cream"
  >
    <RouterLink
      to="/"
      class="text-lg font-bold tracking-wide whitespace-nowrap"
    >
      CasePrompt
    </RouterLink>
    <nav
      class="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm font-bold whitespace-nowrap"
    >
      <RouterLink to="/cases" class="hover:text-kraft">Cases</RouterLink>
      <RouterLink v-if="auth.isLoggedIn" to="/games" class="hover:text-kraft">
        My games
      </RouterLink>
      <RouterLink to="/plans" class="hover:text-kraft">Plans</RouterLink>
      <!-- Hidden from players (OPS-023); the route guard and the API refuse them anyway. -->
      <RouterLink v-if="auth.isAdmin" to="/admin" class="hover:text-kraft">
        Admin
      </RouterLink>
      <template v-if="auth.isLoggedIn">
        <span v-if="auth.user" class="max-w-48 truncate font-normal">{{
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
  <!-- The game screen (from md up) and the admin page (from lg up) fill the window: only
       their panels scroll. -->
  <main
    class="shrink-0 grow p-6 font-mono text-cream"
    :class="{
      'md:flex md:flex-col': route.name === 'game',
      'lg:flex lg:flex-col': route.name === 'admin',
    }"
  >
    <RouterView />
  </main>
</template>
