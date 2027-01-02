<script setup lang="ts" generic="T extends string">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useId,
  useTemplateRef,
} from 'vue';

// A choice in a list, in the look of the site: the browser draws the list of a <select> itself.
// The focus stays on the button; aria-activedescendant tells which option is highlighted.
const props = defineProps<{
  modelValue: T;
  options: { value: T; label: string }[];
  // Read by screen readers: the field has no visible label of its own.
  label: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: T): void;
}>();

const id = useId();
const open = ref(false);
const active = ref(0);
const position = ref({ top: '0px', left: '0px', minWidth: '0px' });
const button = useTemplateRef<HTMLButtonElement>('button');
const list = useTemplateRef<HTMLUListElement>('list');

const selectedLabel = computed(
  () =>
    props.options.find((option) => option.value === props.modelValue)?.label,
);

// The list is `fixed`, so that a container that scrolls (a wide table) does not cut it. It does
// not follow its button: scrolling or resizing closes it.
async function show(): Promise<void> {
  if (open.value || !button.value) return;
  active.value = Math.max(
    0,
    props.options.findIndex((option) => option.value === props.modelValue),
  );
  const box = button.value.getBoundingClientRect();
  position.value = {
    top: `${box.bottom}px`,
    left: `${box.left}px`,
    minWidth: `${box.width}px`,
  };
  open.value = true;
  window.addEventListener('scroll', close, true);
  window.addEventListener('resize', close);

  // Above the button when there is no room below.
  await nextTick();
  const height = list.value?.offsetHeight ?? 0;
  if (box.bottom + height > window.innerHeight && box.top >= height) {
    position.value.top = `${box.top - height}px`;
  }
}

function close(): void {
  open.value = false;
  window.removeEventListener('scroll', close, true);
  window.removeEventListener('resize', close);
}

function choose(index: number): void {
  const option = props.options[index];
  close();
  if (option && option.value !== props.modelValue) {
    emit('update:modelValue', option.value);
  }
}

// Enter and Space also click the button, with a `detail` of 0: they take the highlighted option.
function onClick(event: MouseEvent): void {
  // Safari does not focus a button that is clicked or tapped: without the focus, there would
  // be no blur to close the list.
  button.value?.focus();
  if (!open.value) void show();
  else if (event.detail === 0) choose(active.value);
  else close();
}

function move(index: number): void {
  if (!open.value) void show();
  else {
    active.value = Math.min(Math.max(index, 0), props.options.length - 1);
  }
}

onBeforeUnmount(close);
</script>

<template>
  <div class="inline-block text-sm">
    <button
      ref="button"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="label"
      :aria-expanded="open"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="open ? `${id}-${active}` : undefined"
      :disabled="disabled"
      class="flex w-full min-w-32 cursor-pointer items-center justify-between gap-2 border-b-2 border-noir p-1 text-left outline-none transition-colors duration-150 focus:border-stamp disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11"
      @click="onClick"
      @blur="close"
      @keydown.down.prevent="move(active + 1)"
      @keydown.up.prevent="move(active - 1)"
      @keydown.esc="close"
    >
      {{ selectedLabel }}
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

    <!-- A kraft slip, like the menu of the top bar. mousedown.prevent: the button keeps the focus. -->
    <ul
      v-show="open"
      :id="`${id}-list`"
      ref="list"
      role="listbox"
      :aria-label="label"
      :style="position"
      class="fixed z-20 m-0 list-none border border-kraft-dark bg-kraft p-0 text-noir"
      @mousedown.prevent
    >
      <li
        v-for="(option, index) in options"
        :id="`${id}-${index}`"
        :key="option.value"
        role="option"
        :aria-selected="option.value === modelValue"
        class="cursor-pointer px-3 py-2 pointer-coarse:py-3"
        :class="{
          'bg-kraft-dark': index === active,
          'font-bold': option.value === modelValue,
        }"
        @mouseenter="active = index"
        @click="choose(index)"
      >
        {{ option.label }}
      </li>
    </ul>
  </div>
</template>
