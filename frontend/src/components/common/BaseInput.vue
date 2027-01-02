<script setup lang="ts">
import { useId } from 'vue';

// Attributes (autocomplete, name...) go on the <input>.
// Do not use the native minlength / maxlength for length limits: they count
// UTF-16 units on untrimmed text. Lengths are code points after trimming
// (section 0, API-057): check them in code with [...value.trim()].length
// (passwords are never trimmed: [...value].length).
defineOptions({ inheritAttrs: false });

interface Props {
  modelValue: string;
  label?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** The field has an error shown under it: the line turns red, for screen readers too. */
  invalid?: boolean;
}

withDefaults(defineProps<Props>(), {
  label: '',
  type: 'text',
  placeholder: '',
  required: false,
  disabled: false,
  invalid: false,
});

defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const id = useId();
</script>

<template>
  <div class="flex flex-col gap-1.5 w-full font-mono">
    <label v-if="label" :for="id" class="text-xs font-bold text-noir">
      {{ label }}
    </label>
    <!-- 16 px on touch screens: below that, Safari on iPhone zooms in on focus. -->
    <input
      :id="id"
      v-bind="$attrs"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :aria-invalid="invalid || undefined"
      :class="invalid ? 'border-stamp' : 'border-noir'"
      class="bg-transparent border-b-2 p-2 text-sm pointer-coarse:min-h-11 pointer-coarse:text-base outline-none focus:border-stamp transition-colors disabled:opacity-50"
      @input="
        $emit('update:modelValue', ($event.target as HTMLInputElement).value)
      "
    />
  </div>
</template>
