<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { CostsReport } from '../../api/endpoints.js';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { ErrorCode, Plan, PlanView } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import BaseButton from '../common/BaseButton.vue';
import BaseInput from '../common/BaseInput.vue';
import PaperCard from '../common/PaperCard.vue';

const auth = useAuthStore();

// Days as YYYY-MM-DD, which is what a date input holds. Empty: the API's default (OPS-020).
const from = ref('');
const to = ref('');

const report = ref<CostsReport | null>(null);
const plans = ref<PlanView[]>([]);
const loading = ref(false);
const errorCode = ref<ErrorCode | null>(null);

// Most recent day first, like the call log. The API sends the oldest first.
const days = computed(() => [...(report.value?.perDay ?? [])].reverse());

const totals = computed(() => {
  if (!report.value) return [];
  const { calls, failedCalls, tokensIn, tokensOut, costEur } =
    report.value.totals;
  return [
    { label: 'Calls', value: formatNumber(calls) },
    { label: 'Failed calls', value: formatNumber(failedCalls) },
    { label: 'Tokens in', value: formatNumber(tokensIn) },
    { label: 'Tokens out', value: formatNumber(tokensOut) },
    // Amounts are shown as received, never turned into floats (API-006, DATA-008).
    { label: 'Cost', value: `${costEur} €` },
  ];
});

function formatNumber(value: number): string {
  return value.toLocaleString('en-GB');
}

// API-025, API-055: the name comes from the API. A deleted account has no plan (OPS-022).
function planName(plan: Plan | null): string {
  return plans.value.find((view) => view.plan === plan)?.name ?? '–';
}

async function load(): Promise<void> {
  loading.value = true;
  errorCode.value = null;
  try {
    // The range is checked by the API: `to` before `from`, 366 days at most (OPS-020).
    const [costs, planViews] = await Promise.all([
      api.costs(from.value, to.value),
      api.plans(),
    ]);
    plans.value = planViews;
    report.value = costs;
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    errorCode.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="flex flex-col gap-6 lg:min-h-0 lg:flex-1">
    <PaperCard compact :has-paperclip="false" class="shrink-0">
      <!-- The tab already says it. -->
      <h2 class="sr-only">Costs</h2>

      <div
        class="flex flex-col gap-x-8 gap-y-6 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between"
      >
        <form
          class="flex flex-col gap-4 sm:flex-row sm:items-end"
          @submit.prevent="load"
        >
          <div class="sm:w-44">
            <BaseInput v-model="from" type="date" label="From" />
          </div>
          <div class="sm:w-44">
            <BaseInput v-model="to" type="date" label="To" />
          </div>
          <BaseButton type="submit" :disabled="loading">
            {{ loading ? 'Loading…' : 'Show' }}
          </BaseButton>
        </form>

        <dl v-if="report" class="m-0 flex flex-wrap gap-x-6 gap-y-4">
          <div v-for="total in totals" :key="total.label">
            <dt class="text-xs font-bold">{{ total.label }}</dt>
            <dd class="m-0 text-lg">{{ total.value }}</dd>
          </div>
        </dl>
      </div>

      <!-- Chosen from the code, never the API's "message" (API-051). -->
      <p
        v-if="errorCode"
        role="alert"
        class="m-0 mt-4 text-sm font-bold text-stamp"
      >
        {{ messageFor(errorCode) }}
      </p>

      <!-- The range of the figures on screen, which may not be the one typed above. -->
      <p v-if="days.length > 0" data-test="range" class="m-0 mt-4 text-xs">
        From {{ days[days.length - 1]!.date }} to {{ days[0]!.date }}, in UTC
        days. Simulated failures are not counted.
      </p>
    </PaperCard>

    <!-- Side by side, each scrolling on its own. -->
    <div
      v-if="report"
      class="flex flex-col gap-6 lg:min-h-0 lg:flex-1 lg:flex-row"
    >
      <div class="flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
        <PaperCard compact :has-paperclip="false" class="flex min-h-0 flex-col">
          <h2 class="m-0 mb-2 text-lg font-bold">Per player</h2>
          <p v-if="report.perPlayer.length === 0" class="m-0 text-sm">
            No calls on these days.
          </p>
          <!-- A wide table scrolls in its own container (DESIGN.md, section 8). -->
          <div
            v-else
            class="max-h-80 min-h-0 overflow-auto lg:max-h-none"
            tabindex="0"
            role="region"
            aria-label="Costs per player"
          >
            <table
              data-test="per-player"
              class="w-full border-collapse text-right text-sm"
            >
              <!-- The line under the titles is drawn by the thead: a row border scrolls away.
             1 px higher, or the rows show above it. -->
              <thead
                class="sticky -top-px bg-paper after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-noir"
              >
                <tr class="text-xs">
                  <th scope="col" class="py-2 pr-4 text-left">Player</th>
                  <th scope="col" class="py-2 pr-4 text-left">Plan</th>
                  <th scope="col" class="py-2 pr-4">Games started</th>
                  <th scope="col" class="py-2 pr-4">Calls</th>
                  <th scope="col" class="py-2 pr-4">Cost</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-noir/20">
                <tr
                  v-for="player in report.perPlayer"
                  :key="player.userId ?? 'deleted'"
                >
                  <th scope="row" class="py-2 pr-4 text-left font-normal">
                    <span class="block min-w-40 wrap-anywhere">{{
                      player.email ?? 'Deleted account'
                    }}</span>
                  </th>
                  <td class="py-2 pr-4 text-left">
                    {{ planName(player.plan) }}
                  </td>
                  <td class="py-2 pr-4">
                    {{ formatNumber(player.gamesStarted) }}
                  </td>
                  <td class="py-2 pr-4">{{ formatNumber(player.calls) }}</td>
                  <td class="py-2 pr-4 whitespace-nowrap">
                    {{ player.costEur }} €
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </PaperCard>
      </div>
      <div class="flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
        <PaperCard compact :has-paperclip="false" class="flex min-h-0 flex-col">
          <h2 class="m-0 mb-2 text-lg font-bold">Per day</h2>
          <!-- Up to 366 days (OPS-020). -->
          <div
            class="max-h-80 min-h-0 overflow-auto lg:max-h-none"
            tabindex="0"
            role="region"
            aria-label="Costs per day"
          >
            <table
              data-test="per-day"
              class="w-full border-collapse text-right text-sm"
            >
              <!-- The line under the titles is drawn by the thead: a row border scrolls away.
             1 px higher, or the rows show above it. -->
              <thead
                class="sticky -top-px bg-paper after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-noir"
              >
                <tr class="text-xs">
                  <th scope="col" class="py-2 pr-4 text-left">Day (UTC)</th>
                  <th scope="col" class="py-2 pr-4">Calls</th>
                  <th scope="col" class="py-2 pr-4">Failed</th>
                  <th scope="col" class="py-2 pr-4">Tokens in</th>
                  <th scope="col" class="py-2 pr-4">Tokens out</th>
                  <th scope="col" class="py-2 pr-4">Cost</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-noir/20">
                <tr v-for="day in days" :key="day.date">
                  <th
                    scope="row"
                    class="py-2 pr-4 text-left font-normal whitespace-nowrap"
                  >
                    {{ day.date }}
                  </th>
                  <td class="py-2 pr-4">{{ formatNumber(day.calls) }}</td>
                  <td class="py-2 pr-4">{{ formatNumber(day.failedCalls) }}</td>
                  <td class="py-2 pr-4">{{ formatNumber(day.tokensIn) }}</td>
                  <td class="py-2 pr-4">{{ formatNumber(day.tokensOut) }}</td>
                  <td class="py-2 pr-4 whitespace-nowrap">
                    {{ day.costEur }} €
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </PaperCard>
      </div>
    </div>
  </div>
</template>
