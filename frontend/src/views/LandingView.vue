<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode, PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import PlanCard from '../components/PlanCard.vue';

const auth = useAuthStore();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const loadError = ref<ErrorCode | null>(null);

// GET /api/cases needs an account, but the images are public (API-041): the file name of the
// scene shown here is written down. If that case is retired one day, the photo is left out.
const SCENE_IMAGE = 'bernaise-office.jpg';
const hasPhoto = ref(true);

// The plan of a new account, by its configured name (API-055).
const firstPlan = computed(
  () => plans.value.find((plan) => plan.plan === 'FREE')?.name ?? null,
);

const STEPS = [
  {
    title: 'Investigate',
    text: 'Look around, open drawers, follow your ideas. There is no list of actions: you write what you do, in your own words.',
  },
  {
    title: 'Collect the evidence',
    text: 'What you find goes into your evidence file. Some items prove something, others lead nowhere.',
  },
  {
    title: 'Win the trial',
    text: 'In court, you argue your case with what you found. What you missed, you cannot use.',
  },
];

onMounted(async () => {
  try {
    plans.value = await api.plans();
  } catch (error) {
    loadError.value = errorCodeOf(error);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col gap-14 pt-2">
    <!-- The case file: the welcome on the left, the photo of the scene on the right. -->
    <PaperCard>
      <div
        class="grid items-center gap-8"
        :class="{ 'lg:grid-cols-2 lg:gap-12': hasPhoto }"
      >
        <div class="flex flex-col gap-4">
          <p class="text-sm font-bold text-stamp">
            {{ auth.isLoggedIn ? 'Welcome back.' : 'Welcome to CasePrompt.' }}
          </p>
          <h1 class="text-3xl leading-tight font-bold sm:text-4xl">
            Solve the case. <br class="hidden sm:block" />Then prove it.
          </h1>
          <p>
            Someone is dead, and the room still holds the answer. Type what you
            do: an AI game master tells you what happens next.
          </p>
          <div class="flex flex-wrap gap-3 pt-2">
            <template v-if="auth.isLoggedIn">
              <BaseButton to="/cases">View cases</BaseButton>
              <BaseButton to="/games" variant="kraft">My games</BaseButton>
            </template>
            <template v-else>
              <BaseButton to="/register">Sign up</BaseButton>
              <BaseButton to="/login" variant="kraft">Login</BaseButton>
            </template>
          </div>
        </div>

        <figure
          v-if="hasPhoto"
          class="m-0 rotate-1 border border-paper-edge bg-cream p-3"
        >
          <img
            :src="api.imageUrl(SCENE_IMAGE)"
            alt="An office after a crime: a desk, a broken clock on the floor and a chalk outline."
            class="block aspect-video w-full object-cover"
            @error="hasPhoto = false"
          />
          <figcaption class="pt-3 text-center text-sm">
            Who killed Professor Bernaise?
          </figcaption>
        </figure>
      </div>
    </PaperCard>

    <section class="flex flex-col gap-6">
      <h2 class="text-2xl font-bold">How it works</h2>
      <ol class="m-0 grid list-none gap-6 p-0 md:grid-cols-3">
        <li
          v-for="(step, index) in STEPS"
          :key="step.title"
          class="flex flex-col gap-3 bg-kraft p-6 text-noir"
        >
          <h3 class="text-lg font-bold">{{ index + 1 }}. {{ step.title }}</h3>
          <p class="text-sm leading-relaxed">{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section class="flex flex-col gap-6">
      <div class="flex flex-col gap-2">
        <h2 class="text-2xl font-bold">Plans</h2>
        <p v-if="firstPlan" class="text-sm">
          Every new account starts with {{ firstPlan }}.
        </p>
      </div>

      <p v-if="loading" class="text-sm">Loading…</p>

      <ErrorCard v-else-if="loadError" :code="loadError" />

      <div v-else class="grid gap-8 pt-2 sm:grid-cols-2">
        <PlanCard v-for="plan in plans" :key="plan.plan" :plan="plan" />
      </div>
    </section>

    <p class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <span>This is a school project: no payment is taken.</span>
      <RouterLink to="/legal" class="underline hover:text-kraft">
        Legal information and privacy
      </RouterLink>
    </p>
  </div>
</template>
