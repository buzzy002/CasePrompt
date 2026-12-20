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
    class="relative w-full bg-paper border border-paper-edge shadow-2xl p-8 sm:p-10 font-mono"
  >
    <!-- The paperclip holding the sheet: decoration only, on the right so it never touches
         the heading. It sticks out 20 px above the sheet; on the sheet, its wire ends about
         5 px before the content (its shadow about 3 px), inside the 32 px padding of small
         screens: it never covers an image or a button at the top right of the content.
         Like a real clip, its inner loop is behind the sheet: only the outer loop is drawn
         on the paper, and the inner leg stops at the top edge of the sheet (y = 21.6 in the
         viewBox, i.e. 19 px down at this size). Change -top-5 or h-12 and that y must change. -->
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
        d="M14 21.6 V9 a6 6 0 0 0 -12 0 V46 a8 8 0 0 0 16 0 V26"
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
