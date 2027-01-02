<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, type RouteLocationRaw } from 'vue-router';

interface Props {
  variant?: 'primary' | 'danger' | 'kraft';
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  // When set, the button is a link that navigates (RouterLink), with the same look.
  // A link cannot be disabled: `disabled` and `type` only apply to a real button.
  to?: RouteLocationRaw;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  disabled: false,
  type: 'button',
  to: undefined,
});

defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();

const variantClass = computed(() => ({
  'bg-noir text-cream hover:bg-noir-light': props.variant === 'primary',
  'bg-stamp text-white hover:bg-stamp-dark': props.variant === 'danger',
  'bg-kraft text-noir hover:bg-kraft-dark': props.variant === 'kraft',
}));
</script>

<template>
  <!-- On touch screens, py-3 makes the button 44 px high. -->
  <RouterLink
    v-if="to !== undefined"
    :to="to"
    class="inline-block text-center font-mono text-sm font-bold tracking-wide py-2.5 px-5 pointer-coarse:py-3 transition-colors duration-150"
    :class="variantClass"
  >
    <slot />
  </RouterLink>
  <button
    v-else
    :type="type"
    :disabled="disabled"
    class="font-mono text-sm font-bold tracking-wide py-2.5 px-5 pointer-coarse:py-3 cursor-pointer transition-colors duration-150 border-none disabled:opacity-50 disabled:cursor-not-allowed"
    :class="variantClass"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>
