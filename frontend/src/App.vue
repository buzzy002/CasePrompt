<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import UserMenu from './components/UserMenu.vue';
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
</script>

<template>
  <!-- On a small screen the menu wraps under the logo instead of squeezing it. The safe area
       insets keep the content clear of the notch (viewport-fit=cover, index.html). -->
  <header
    class="flex flex-wrap items-center justify-between gap-x-4 bg-noir pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-2 pl-[max(1rem,env(safe-area-inset-left))] font-mono text-cream md:gap-x-6 md:gap-y-2 md:pt-[max(1rem,env(safe-area-inset-top))] md:pr-[max(1.5rem,env(safe-area-inset-right))] md:pb-4 md:pl-[max(1.5rem,env(safe-area-inset-left))]"
  >
    <RouterLink
      to="/"
      class="text-lg font-bold tracking-wide whitespace-nowrap pointer-coarse:py-2"
    >
      CasePrompt<span class="logo-cursor" aria-hidden="true">_</span>
    </RouterLink>
    <!-- The link of the current page is underlined (style.css). -->
    <nav
      class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold whitespace-nowrap md:gap-x-6"
    >
      <RouterLink to="/cases" class="hover:text-kraft pointer-coarse:py-3">
        Cases
      </RouterLink>
      <RouterLink to="/plans" class="hover:text-kraft pointer-coarse:py-3">
        Plans
      </RouterLink>
      <!-- Hidden from players (OPS-023); the route guard and the API refuse them anyway. -->
      <RouterLink
        v-if="auth.isAdmin"
        to="/admin"
        class="hover:text-kraft pointer-coarse:py-3"
      >
        Admin
      </RouterLink>
      <UserMenu v-if="auth.isLoggedIn" />
      <template v-else>
        <RouterLink to="/login" class="hover:text-kraft pointer-coarse:py-3">
          Login
        </RouterLink>
        <RouterLink to="/register" class="hover:text-kraft pointer-coarse:py-3">
          Sign up
        </RouterLink>
      </template>
    </nav>
  </header>
  <!-- The game screen (from md up) and the admin page (from lg up) fill the window: only
       their panels scroll. -->
  <main
    class="shrink-0 grow pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] font-mono text-cream md:pt-6 md:pr-[max(1.5rem,env(safe-area-inset-right))] md:pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pl-[max(1.5rem,env(safe-area-inset-left))]"
    :class="{
      'md:flex md:flex-col': route.name === 'game',
      'lg:flex lg:flex-col': route.name === 'admin',
    }"
  >
    <RouterView />
  </main>
</template>
