<script setup lang="ts">
// An open kraft folder lying on the desk: its tab carries the title, the sheets lie inside.
defineProps<{
  title: string;
}>();
</script>

<template>
  <section class="flex min-h-0 flex-col">
    <!-- The tab, and on the desk next to it, what the game needs at a glance. -->
    <div class="flex shrink-0 items-end justify-between gap-4">
      <h2
        class="relative m-0 -mb-px bg-kraft py-2 pr-10 pl-5 text-lg font-bold text-noir [clip-path:polygon(0_0,calc(100%-1.5rem)_0,100%_100%,0_100%)]"
      >
        {{ title }}
      </h2>
      <div class="min-w-0 pb-2"><slot name="aside" /></div>
    </div>

    <!-- The folder. The darker edge is the fold of the cardboard. -->
    <div
      class="flex min-h-0 grow flex-col border-b-4 border-kraft-dark bg-kraft p-3 sm:p-4"
    >
      <div class="relative flex min-h-0 grow flex-col">
        <!-- An older sheet, a little askew under the top one: decoration only. -->
        <div
          class="absolute inset-0 rotate-[0.6deg] border border-kraft-dark bg-paper-edge"
          aria-hidden="true"
        ></div>
        <slot />
      </div>
    </div>
  </section>
</template>
