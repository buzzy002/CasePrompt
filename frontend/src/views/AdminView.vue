<script setup lang="ts">
import { ref } from 'vue';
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

const active = ref<TabKey>('users');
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
      <!-- Plain buttons, each reached with Tab: the ARIA tab roles would promise arrow keys. -->
      <div role="group" aria-label="Admin sections" class="flex">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          :aria-pressed="active === tab.key"
          class="cursor-pointer px-4 py-2.5 text-sm font-bold transition-colors duration-150 sm:px-5 pointer-coarse:py-3"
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

    <div class="flex flex-col lg:min-h-0 lg:flex-1">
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
