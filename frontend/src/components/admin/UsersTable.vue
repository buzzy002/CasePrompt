<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import type { AdminUserRow } from '../../api/endpoints.js';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { ErrorCode, Plan, PlanView, Role } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import ErrorCard from '../common/ErrorCard.vue';
import PaperCard from '../common/PaperCard.vue';

const auth = useAuthStore();

const users = ref<AdminUserRow[] | null>(null);
const plans = ref<PlanView[]>([]);
const loadError = ref<ErrorCode | null>(null);

// By user id: several rows can be saved at the same time.
const saving = ref(new Set<string>());
const saveErrors = ref(new Map<string, ErrorCode>());

// The enum values never appear on screen (section 0).
const ROLE_LABELS: Record<Role, string> = {
  PLAYER: 'Player',
  ADMINISTRATOR: 'Administrator',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function load(): Promise<void> {
  try {
    // The whole list, without pagination (API-032). The plan names are never written here
    // (API-025, API-055).
    const [userRows, planViews] = await Promise.all([
      api.listUsers(),
      api.plans(),
    ]);
    plans.value = planViews;
    users.value = userRows;
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    loadError.value = errorCodeOf(error);
  }
}

// API-030: the plan only, and it applies at once (OPS-004).
async function changePlan(user: AdminUserRow, event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement;
  saving.value.add(user.id);
  saveErrors.value.delete(user.id);
  try {
    const updated = await api.patchUser(user.id, select.value as Plan);
    user.plan = updated.plan;
    // The administrator's own row: the store holds their plan too.
    if (auth.user?.id === updated.id) auth.user.plan = updated.plan;
  } catch (error) {
    auth.handleApiError(error);
    saveErrors.value.set(user.id, errorCodeOf(error));
  } finally {
    // The row is drawn again with `user.plan`: after a failure, the old plan is back.
    saving.value.delete(user.id);
  }
  // A field loses the keyboard focus when it is disabled: give it back.
  await nextTick();
  if (document.activeElement === document.body) select.focus();
}

onMounted(load);
</script>

<template>
  <ErrorCard v-if="loadError" :code="loadError" />

  <PaperCard
    v-else
    compact
    :has-paperclip="false"
    class="flex min-h-0 flex-col"
  >
    <h2 class="m-0 mb-4 text-lg font-bold">Users</h2>

    <p v-if="users === null" class="m-0 text-sm">Loading the users…</p>

    <!-- A wide table scrolls in its own container (DESIGN.md, section 8). -->
    <div v-else class="min-h-0 overflow-auto">
      <table class="w-full border-collapse text-left text-sm">
        <thead class="sticky top-0 z-10 bg-paper">
          <tr class="border-b-2 border-noir text-xs">
            <th scope="col" class="py-2 pr-4">Email</th>
            <th scope="col" class="py-2 pr-4">Role</th>
            <th scope="col" class="py-2 pr-4">Plan</th>
            <th scope="col" class="py-2 whitespace-nowrap">Created</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-noir/20">
          <tr v-for="user in users" :key="user.id">
            <th scope="row" class="py-3 pr-4 font-normal">
              <!-- An email can have 254 characters (API-020): it wraps. -->
              <span class="block min-w-40 wrap-anywhere">{{ user.email }}</span>
            </th>
            <td class="py-3 pr-4">{{ ROLE_LABELS[user.role] }}</td>
            <td class="py-3 pr-4">
              <select
                :value="user.plan"
                :disabled="saving.has(user.id)"
                :aria-label="`Plan of ${user.email}`"
                class="cursor-pointer border-b-2 border-noir bg-transparent p-1 outline-none transition-colors duration-150 focus:border-stamp disabled:cursor-not-allowed disabled:opacity-50"
                @change="changePlan(user, $event)"
              >
                <option
                  v-for="plan in plans"
                  :key="plan.plan"
                  :value="plan.plan"
                >
                  {{ plan.name }}
                </option>
              </select>
              <!-- Chosen from the code, never the API's "message" (API-051). -->
              <p
                v-if="saveErrors.has(user.id)"
                role="alert"
                class="m-0 mt-1 font-bold text-stamp"
              >
                {{ messageFor(saveErrors.get(user.id)!) }}
              </p>
            </td>
            <td class="py-3 whitespace-nowrap">
              {{ formatDate(user.createdAt) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </PaperCard>
</template>
