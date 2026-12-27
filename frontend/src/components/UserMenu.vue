<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';

// The signed-in player's menu, in the top bar: the email opens it.
const auth = useAuthStore();
const router = useRouter();

const id = useId();
const open = ref(false);
const root = useTemplateRef<HTMLElement>('root');
const toggle = useTemplateRef<HTMLButtonElement>('toggle');

// A click or the focus leaving the menu closes it.
function closeFromOutside(target: EventTarget | null): void {
  if (!(target instanceof Node) || !root.value?.contains(target)) {
    open.value = false;
  }
}

function onPointerDown(event: Event): void {
  closeFromOutside(event.target);
}

// relatedTarget is null when the focus goes nowhere, as in a click on plain text of the menu:
// a click outside is already handled above.
function onFocusOut(event: FocusEvent): void {
  if (event.relatedTarget !== null) closeFromOutside(event.relatedTarget);
}

onMounted(() => document.addEventListener('pointerdown', onPointerDown));
onBeforeUnmount(() =>
  document.removeEventListener('pointerdown', onPointerDown),
);

function onEscape(): void {
  if (!open.value) return;
  open.value = false;
  toggle.value?.focus();
}

async function logout(): Promise<void> {
  open.value = false;
  auth.logout();
  await router.push('/');
}
</script>

<template>
  <div
    ref="root"
    class="relative"
    @keydown.esc="onEscape"
    @focusout="onFocusOut"
  >
    <button
      ref="toggle"
      type="button"
      class="flex cursor-pointer items-center gap-2 font-normal hover:text-kraft"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = !open"
    >
      <!-- While the user is not loaded, the button keeps a name. -->
      <span class="max-w-48 truncate">{{
        auth.user?.email ?? 'My account'
      }}</span>
      <svg
        class="h-2 w-3 shrink-0"
        :class="{ 'rotate-180': open }"
        viewBox="0 0 12 8"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="M1 1.5 6 6.5 11 1.5" />
      </svg>
    </button>

    <!-- A kraft slip under the email: paper would blend into the cards it covers. On a small
         screen the email may be on the left of its line, so the slip starts there. -->
    <ul
      v-show="open"
      :id="id"
      class="absolute top-full left-0 z-20 m-0 mt-2 w-full min-w-40 list-none border border-kraft-dark bg-kraft p-0 text-noir sm:right-0 sm:left-auto"
    >
      <li>
        <RouterLink
          to="/account"
          class="block px-4 py-2.5 hover:bg-kraft-dark"
          @click="open = false"
        >
          My account
        </RouterLink>
      </li>
      <li>
        <RouterLink
          to="/games"
          class="block px-4 py-2.5 hover:bg-kraft-dark"
          @click="open = false"
        >
          My games
        </RouterLink>
      </li>
      <li class="border-t border-noir/20">
        <button
          type="button"
          class="block w-full cursor-pointer px-4 py-2.5 text-left font-bold hover:bg-kraft-dark"
          @click="logout"
        >
          Logout
        </button>
      </li>
    </ul>
  </div>
</template>
