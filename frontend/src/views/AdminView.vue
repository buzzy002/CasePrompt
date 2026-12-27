<script setup lang="ts">
import { nextTick, ref, useId } from 'vue';
import SimulatedFailureSwitch from '../components/admin/SimulatedFailureSwitch.vue';
import UsersTable from '../components/admin/UsersTable.vue';
import PaperCard from '../components/common/PaperCard.vue';

// OPS-023: the administrator dashboard. The route guard keeps players out.
const TABS = [
  { key: 'users', label: 'Users' },
  { key: 'costs', label: 'Costs' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const id = useId();
const active = ref<TabKey>('users');

// With two tabs, the left and right arrows both go to the other one.
async function selectOther(event: KeyboardEvent): Promise<void> {
  const tablist = event.currentTarget as HTMLElement;
  active.value = active.value === 'users' ? 'costs' : 'users';
  await nextTick();
  tablist.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
}
</script>

<template>
  <section class="mx-auto flex max-w-6xl flex-col gap-6">
    <h1 class="text-2xl font-bold text-cream">Admin</h1>

    <div
      role="tablist"
      aria-label="Admin sections"
      class="flex border-b-2 border-kraft"
      @keydown.left.prevent="selectOther"
      @keydown.right.prevent="selectOther"
    >
      <button
        v-for="tab in TABS"
        :id="`${id}-tab-${tab.key}`"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="active === tab.key"
        :aria-controls="`${id}-panel`"
        :tabindex="active === tab.key ? 0 : -1"
        class="cursor-pointer px-5 py-2.5 text-sm font-bold transition-colors duration-150"
        :class="
          active === tab.key
            ? 'bg-kraft text-noir'
            : 'text-cream hover:text-kraft'
        "
        @click="active = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <div
      :id="`${id}-panel`"
      role="tabpanel"
      :aria-labelledby="`${id}-tab-${active}`"
    >
      <div
        v-if="active === 'users'"
        class="flex flex-col gap-6 lg:flex-row lg:items-start"
      >
        <UsersTable class="min-w-0 lg:flex-1" />
        <SimulatedFailureSwitch class="lg:w-72 lg:shrink-0" />
      </div>

      <!-- The cost figures and the call log come with F13. -->
      <PaperCard v-else compact :has-paperclip="false">
        <p class="m-0 text-sm">Nothing here yet.</p>
      </PaperCard>
    </div>
  </section>
</template>
