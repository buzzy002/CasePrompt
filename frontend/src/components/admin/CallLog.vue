<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { CallRow } from '../../api/endpoints.js';
import { errorCodeOf, messageFor } from '../../api/errorMessages.js';
import { api } from '../../api/index.js';
import type { ErrorCode } from '../../api/types.js';
import { useAuthStore } from '../../stores/auth.js';
import BaseButton from '../common/BaseButton.vue';
import PaperCard from '../common/PaperCard.vue';
import { FAILURE_LABELS } from './failures.js';

const auth = useAuthStore();

// null until the first page is there.
const rows = ref<CallRow[] | null>(null);
const nextCursor = ref<string | null>(null);
const loading = ref(false);
const errorCode = ref<ErrorCode | null>(null);

// The enum values never appear on screen (section 0).
const PHASE_LABELS: Record<CallRow['phase'], string> = {
  INVESTIGATION: 'Investigation',
  RESOLUTION: 'Trial',
};

// In UTC, like the days of the cost figures (OPS-020).
function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'UTC' });
}

// A failed call has no tokens and may have no cost or HTTP status (OPS-013).
function formatNumber(value: number | null): string {
  return value === null ? '–' : value.toLocaleString('en-GB');
}

// OPS-013: newest first. The next page starts after `nextCursor`, null on the last page.
async function loadMore(): Promise<void> {
  loading.value = true;
  errorCode.value = null;
  try {
    const page = await api.calls({ cursor: nextCursor.value });
    rows.value = [...(rows.value ?? []), ...page.rows];
    nextCursor.value = page.nextCursor;
  } catch (error) {
    // An expired session goes back to the login page (API-002).
    auth.handleApiError(error);
    errorCode.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
}

onMounted(loadMore);
</script>

<template>
  <PaperCard compact :has-paperclip="false" class="flex min-h-0 flex-col">
    <!-- The tab already says it. -->
    <h2 class="sr-only">Call log</h2>

    <p v-if="rows?.length === 0" class="m-0 text-sm">No calls yet.</p>

    <!-- The rows scroll in their own container, so that the column titles and "Load more"
         stay in sight. On a small screen it also scrolls sideways (DESIGN.md, section 8). -->
    <div
      v-else-if="rows"
      class="max-h-[70dvh] min-h-0 overflow-auto lg:max-h-none"
      tabindex="0"
      role="region"
      aria-label="Calls"
    >
      <table class="w-full border-collapse text-left text-sm">
        <!-- The line under the titles is drawn by the thead: a row border scrolls away.
             1 px higher, or the rows show above it. -->
        <thead
          class="sticky -top-px bg-paper after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-noir"
        >
          <tr class="text-xs whitespace-nowrap">
            <th scope="col" class="py-2 pr-4">Date (UTC)</th>
            <th scope="col" class="py-2 pr-4">Player</th>
            <th scope="col" class="py-2 pr-4">Phase</th>
            <th scope="col" class="py-2 pr-4">Model</th>
            <th scope="col" class="py-2 pr-4">Result</th>
            <th scope="col" class="py-2 pr-4 text-right">Tokens in / out</th>
            <th scope="col" class="py-2 pr-4 text-right">Cost</th>
            <th scope="col" class="py-2 pr-4 text-right">Duration</th>
          </tr>
        </thead>
        <!-- Two short lines per cell rather than more columns: the cost stays in sight. -->
        <tbody class="divide-y divide-noir/20">
          <tr v-for="row in rows" :key="row.id" class="align-top">
            <td class="py-2 pr-4 whitespace-nowrap">
              <span class="block">{{ formatDay(row.createdAt) }}</span>
              <span class="block text-xs">{{ formatTime(row.createdAt) }}</span>
            </td>
            <td class="py-2 pr-4">
              <span class="block min-w-40 wrap-anywhere">{{
                row.userEmail ?? 'Deleted account'
              }}</span>
            </td>
            <td class="py-2 pr-4">{{ PHASE_LABELS[row.phase] }}</td>
            <td class="py-2 pr-4">
              <span class="block min-w-36 wrap-anywhere">{{ row.model }}</span>
            </td>
            <td class="py-2 pr-4 whitespace-nowrap">
              <span v-if="row.success" class="block">Success</span>
              <span v-else class="block font-bold text-stamp">{{
                row.failureKind ? FAILURE_LABELS[row.failureKind] : 'Failed'
              }}</span>
              <span v-if="row.httpStatus !== null" class="block text-xs">
                HTTP {{ row.httpStatus }}
              </span>
              <span
                v-if="row.simulated"
                data-test="simulated"
                class="inline-block bg-kraft px-1.5 pt-0.5 text-xs font-bold"
              >
                Simulated
              </span>
            </td>
            <td class="py-2 pr-4 text-right whitespace-nowrap">
              {{ formatNumber(row.tokensIn) }} /
              {{ formatNumber(row.tokensOut) }}
            </td>
            <!-- Amounts as received, never turned into floats (API-006, DATA-008). -->
            <td class="py-2 pr-4 text-right whitespace-nowrap">
              <span class="block">{{
                row.costEur === null ? '–' : `${row.costEur} €`
              }}</span>
              <span v-if="row.costUsd !== null" class="block text-xs">
                {{ row.costUsd }} $
              </span>
            </td>
            <td class="py-2 pr-4 text-right whitespace-nowrap">
              {{ formatNumber(row.durationMs) }} ms
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Chosen from the code, never the API's "message" (API-051). -->
    <p
      v-if="errorCode"
      role="alert"
      class="m-0 mt-4 text-sm font-bold text-stamp"
    >
      {{ messageFor(errorCode) }}
    </p>

    <p v-if="rows === null && loading" class="m-0 text-sm">
      Loading the calls…
    </p>
    <!-- The first page failed: there is no cursor yet, ask for it again. -->
    <div v-else-if="rows === null" class="mt-4 shrink-0">
      <BaseButton variant="kraft" @click="loadMore">Try again</BaseButton>
    </div>
    <div v-else-if="nextCursor" class="mt-4 shrink-0">
      <BaseButton variant="kraft" :disabled="loading" @click="loadMore">
        {{ loading ? 'Loading…' : 'Load more' }}
      </BaseButton>
    </div>
  </PaperCard>
</template>
