<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode, PlanView } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';
import BaseButton from '../components/common/BaseButton.vue';
import ErrorCard from '../components/common/ErrorCard.vue';
import PaperCard from '../components/common/PaperCard.vue';
import LegalFooter from '../components/LegalFooter.vue';
import PlanCard from '../components/PlanCard.vue';

const auth = useAuthStore();

const plans = ref<PlanView[]>([]);
const loading = ref(true);
const loadError = ref<ErrorCode | null>(null);

// GET /api/cases needs an account, but the images are public (API-041): the file name of the
// scene and the title of the case are written down here, so a change of the case file must
// be copied. If the image cannot be loaded, the photo is left out.
const SCENE_IMAGE = 'bernaise-office.jpg';
const hasPhoto = ref(true);

// The plan of a new account, by its configured name (API-055).
const firstPlan = computed(
  () => plans.value.find((plan) => plan.plan === 'FREE')?.name ?? null,
);

const STEPS = [
  {
    title: 'Investigate',
    tilt: '-rotate-2',
    text: 'Look around, open drawers, follow your ideas. There is no list of actions: you write what you do, in your own words.',
  },
  {
    title: 'Collect the evidence',
    tilt: 'rotate-1',
    text: 'What you find goes into your evidence file. Some items prove something, others lead nowhere.',
  },
  {
    title: 'Win the trial',
    tilt: '-rotate-1',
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
  <div class="mx-auto flex max-w-5xl flex-col gap-12 md:gap-5">
    <!-- The first screen. From lg up it fills the window exactly, under the top bar and the
         padding of the page (5.25rem): the notes show without scrolling, and the plans only
         come after. In a low window everything is compact; a roomy one (style.css) gets
         the airy version. The notes and the photo take the height left. -->
    <div
      class="flex flex-col gap-12 md:gap-5 lg:min-h-[calc(100dvh-5.25rem)] lg:justify-evenly lg:pb-5 roomy:gap-10"
    >
      <!-- The case file: the welcome on the left, the photo of the scene on the right. -->
      <PaperCard compact class="max-md:p-8 roomy:p-10">
        <div
          class="grid items-center gap-8 roomy:gap-12"
          :class="{ 'md:grid-cols-[1fr_auto]': hasPhoto }"
        >
          <div class="flex flex-col gap-4 md:gap-2 roomy:gap-4">
            <p class="text-sm font-bold text-stamp">
              {{ auth.isLoggedIn ? 'Welcome back.' : 'Welcome to CasePrompt.' }}
            </p>
            <h1
              class="text-3xl leading-tight font-bold text-balance roomy:text-4xl"
            >
              Solve the case. Then prove it.
            </h1>
            <p>
              Someone is dead, and the room still holds the answer. Type what
              you do: an AI game master tells you what happens next.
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
            class="m-0 rotate-1 border border-paper-edge bg-cream p-3 md:w-72 md:p-2 lg:w-[clamp(18rem,calc(100dvh-24rem),29rem)] roomy:p-3"
          >
            <img
              :src="api.imageUrl(SCENE_IMAGE)"
              alt="An office after a crime: a desk, a broken clock on the floor and a chalk outline."
              class="block aspect-video w-full object-cover"
              @error="hasPhoto = false"
            />
            <figcaption
              class="pt-3 text-center text-sm md:pt-1.5 md:text-xs roomy:pt-3 roomy:text-sm"
            >
              Who killed Professor Bernaise?
            </figcaption>
          </figure>
        </div>
      </PaperCard>

      <section
        class="flex flex-col gap-6 md:gap-3 lg:max-h-84 lg:min-h-fit lg:grow roomy:max-h-96 roomy:gap-6"
      >
        <h2 class="text-2xl font-bold md:text-lg roomy:text-2xl">
          How it works
        </h2>
        <!-- Three sticky notes, a little askew. The corner at the bottom right is cut off, and a
           darker triangle shows the back of the paper folded over it. -->
        <ol class="m-0 grid grow list-none gap-8 p-0 md:grid-cols-3">
          <li
            v-for="(step, index) in STEPS"
            :key="step.title"
            class="relative flex flex-col gap-2 bg-note p-6 pb-10 text-noir md:gap-1 md:p-4 md:pb-8 lg:pb-5 lg:tall:p-6 roomy:gap-2 roomy:p-6 roomy:pb-10 [clip-path:polygon(0_0,100%_0,100%_calc(100%-1.75rem),calc(100%-1.75rem)_100%,0_100%)] after:absolute after:right-0 after:bottom-0 after:size-7 after:bg-note-dark after:[clip-path:polygon(0_0,100%_0,0_100%)] roomy:min-h-72"
            :class="step.tilt"
          >
            <div
              class="flex flex-col gap-2 font-bold md:flex-row md:items-baseline roomy:flex-col"
            >
              <span
                class="text-3xl md:text-xl lg:tall:text-2xl roomy:text-3xl"
                aria-hidden="true"
                >{{ index + 1 }}</span
              >
              <h3 class="text-lg md:text-base lg:tall:text-lg">
                {{ step.title }}
              </h3>
            </div>
            <p class="text-sm leading-relaxed lg:tall:text-base">
              {{ step.text }}
            </p>
          </li>
        </ol>
      </section>
    </div>

    <section class="flex flex-col gap-6 md:pt-6">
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

    <LegalFooter>
      <p>This is a school project: no payment is taken.</p>
    </LegalFooter>
  </div>
</template>
