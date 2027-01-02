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
      class="flex cursor-pointer items-center gap-2 font-normal hover:text-kraft pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = !open"
    >
      <!-- On a small screen the email would take a line of its own: an icon stands for it,
           and the email stays for screen readers. -->
      <svg
        class="h-5 w-5 shrink-0 sm:hidden"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <circle cx="10" cy="6" r="4" />
        <path d="M2.5 19a7.5 7.5 0 0 1 15 0" />
      </svg>
      <!-- While the user is not loaded, the button keeps a name. -->
      <span class="max-w-48 truncate max-sm:sr-only">{{
        auth.user?.email ?? 'Profile'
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

    <!-- A kraft slip under the button: paper would blend into the cards it covers. It is
         aligned on the right, so that it stays on a small screen. -->
    <ul
      v-show="open"
      :id="id"
      class="absolute top-full right-0 z-20 m-0 mt-2 w-full min-w-40 list-none border border-kraft-dark bg-kraft p-0 text-noir"
    >
      <li>
        <RouterLink
          to="/account"
          class="block px-4 py-2.5 hover:bg-kraft-dark pointer-coarse:py-3"
          @click="open = false"
        >
          Profile
        </RouterLink>
      </li>
      <li>
        <RouterLink
          to="/games"
          class="block px-4 py-2.5 hover:bg-kraft-dark pointer-coarse:py-3"
          @click="open = false"
        >
          My games
        </RouterLink>
      </li>
      <li class="border-t border-noir/20">
        <button
          type="button"
          class="block w-full cursor-pointer px-4 py-2.5 text-left font-bold hover:bg-kraft-dark pointer-coarse:py-3"
          @click="logout"
        >
          Logout
        </button>
      </li>
    </ul>
  </div>
</template>
