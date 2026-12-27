<script setup lang="ts">
interface Props {
  hasPaperclip?: boolean;
  // Less padding, for the panels of the game screen.
  compact?: boolean;
}

withDefaults(defineProps<Props>(), {
  hasPaperclip: true,
  compact: false,
});

// text-noir below: the page's own text colour is cream, unreadable on paper (DESIGN.md,
// section 2).
</script>

<template>
  <div
    class="relative w-full bg-paper border border-paper-edge shadow-2xl font-mono text-noir"
    :class="compact ? 'p-5' : 'p-8 sm:p-10'"
  >
    <!-- The paperclip holding the sheet: decoration only, on the right so it never touches
         the heading. It sticks out 20 px above the sheet; on the sheet it ends about 12 px
         before the content, inside the 32 px padding of small screens, so it never covers
         an image or a button at the top right of the content.
         Like a real clip, it is in two layers. The inner loop lies on the paper (front).
         The outer loop goes behind the sheet (back): it is drawn whole, inside a 20 px box
         that stops on the 1 px border of the sheet, so only the part above the paper shows,
         with no gap at the edge even when the page is zoomed. -->
    <div
      v-if="hasPaperclip"
      class="pointer-events-none absolute -top-5 right-8 h-12 w-5 drop-shadow-[1px_2px_1px_var(--color-clip-shadow)]"
      aria-hidden="true"
    >
      <div class="absolute inset-x-0 top-0 h-5 overflow-hidden">
        <svg
          class="h-12 w-5"
          viewBox="0 0 20 56"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
          focusable="false"
        >
          <path
            class="stroke-clip"
            stroke-width="2.2"
            d="M2 9 V46 a8 8 0 0 0 16 0 V30"
          />
        </svg>
      </div>
      <svg
        class="absolute inset-0 h-12 w-5"
        viewBox="0 0 20 56"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        focusable="false"
      >
        <path
          class="stroke-clip"
          stroke-width="2.2"
          d="M6 24 V42 a4 4 0 0 0 8 0 V9 a6 6 0 0 0 -12 0"
        />
        <path
          class="stroke-clip-shine"
          stroke-width="0.8"
          d="M2.8 10 a5.2 5.2 0 0 1 3.6 -5"
        />
      </svg>
    </div>
    <slot />
  </div>
</template>
