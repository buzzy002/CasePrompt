<script setup lang="ts">
import { nextTick, ref, useId } from 'vue';
import CallLog from '../components/admin/CallLog.vue';
import CostsPanel from '../components/admin/CostsPanel.vue';
import SimulatedFailureSwitch from '../components/admin/SimulatedFailureSwitch.vue';
import UsersTable from '../components/admin/UsersTable.vue';

// OPS-023: the administrator dashboard. The route guard keeps players out.
const TABS = [
  { key: 'users', label: 'Users' },
  { key: 'costs', label: 'Costs' },
  { key: 'calls', label: 'Call log' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const id = useId();
const active = ref<TabKey>('users');

// The left and right arrows go round the tabs.
async function move(event: KeyboardEvent, step: 1 | -1): Promise<void> {
  const tablist = event.currentTarget as HTMLElement;
  const index = TABS.findIndex((tab) => tab.key === active.value);
  active.value = TABS[(index + step + TABS.length) % TABS.length]!.key;
  await nextTick();
  tablist.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
}
</script>

<template>
  <!-- From lg up the page fills the window and only the tables scroll, unless the window is
       very low. Below, the page scrolls. -->
  <section
    class="mx-auto flex w-full max-w-6xl flex-col gap-6 lg:min-h-[26rem] lg:flex-1 lg:basis-0"
  >
    <div
      class="flex flex-wrap items-end gap-x-8 gap-y-3 border-b-2 border-kraft"
    >
      <h1 class="pb-1 text-2xl font-bold text-cream">Admin</h1>
      <div
        role="tablist"
        aria-label="Admin sections"
        class="flex"
        @keydown.left.prevent="move($event, -1)"
        @keydown.right.prevent="move($event, 1)"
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
    </div>

    <div
      :id="`${id}-panel`"
      role="tabpanel"
      class="flex flex-col lg:min-h-0 lg:flex-1"
      :aria-labelledby="`${id}-tab-${active}`"
    >
      <div
        v-if="active === 'users'"
        class="flex flex-col gap-6 lg:min-h-0 lg:flex-1 lg:flex-row"
      >
        <div class="flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
          <UsersTable />
        </div>
        <SimulatedFailureSwitch class="lg:w-72 lg:shrink-0 lg:self-start" />
      </div>

      <CostsPanel v-else-if="active === 'costs'" />
      <CallLog v-else />
    </div>
  </section>
</template>
