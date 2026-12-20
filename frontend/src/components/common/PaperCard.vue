<script setup lang="ts">
interface Props {
  hasPaperclip?: boolean;
}

withDefaults(defineProps<Props>(), {
  hasPaperclip: true,
});
</script>

<template>
  <div
    class="relative w-full bg-[#fbfbf9] border border-[#d9d2c5] shadow-2xl p-8 sm:p-10 font-mono"
  >
    <!-- The paperclip holding the sheet: decoration only. One wire, two nested loops, on
         the right so it never touches the heading. It sticks out 20 px above the sheet and
         ends about 6 px before the content, inside the 32 px padding of small screens: it
         never covers an image or a button that starts at the top right of the content. -->
    <svg
      v-if="hasPaperclip"
      class="pointer-events-none absolute -top-5 right-8 h-12 w-5 drop-shadow-[1px_2px_1px_rgba(0,0,0,0.35)]"
      viewBox="0 0 20 56"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path
        class="stroke-clip"
        stroke-width="2.2"
        d="M6 17 V42 a4 4 0 0 0 8 0 V9 a6 6 0 0 0 -12 0 V46 a8 8 0 0 0 16 0 V17"
      />
      <path
        class="stroke-clip-shine"
        stroke-width="0.8"
        d="M2.8 10 a5.2 5.2 0 0 1 3.6 -5"
      />
    </svg>
    <slot />
  </div>
</template>
