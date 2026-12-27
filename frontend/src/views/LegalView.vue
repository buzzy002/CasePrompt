<script setup lang="ts">
import { RouterLink } from 'vue-router';
import PaperCard from '../components/common/PaperCard.vue';
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <PaperCard class="flex flex-col gap-6">
      <h1 class="text-2xl font-bold">Legal information and privacy</h1>

      <section class="flex flex-col gap-2">
        <h2 class="text-lg font-bold">Who runs this site</h2>
        <p>
          CasePrompt is run by the CasePrompt team, as a school project at
          IFOSUP Wavre.
        </p>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-lg font-bold">What we store, and why</h2>
        <ul class="list-disc pl-5">
          <li>Your email, to identify your account when you log in.</li>
          <li>
            A hash of your password, to check it. The password itself is not
            stored.
          </li>
          <li>Your plan, to apply your monthly number of games.</li>
          <li>
            Your games and the texts you type, so you can resume and read them
            again.
          </li>
          <li>
            A log of calls to the AI (date, model, size, cost, duration and
            result), to follow costs and failures.
          </li>
        </ul>
        <p>We ask for nothing else when you sign up.</p>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-lg font-bold">Artificial intelligence</h2>
        <p>
          The narration is written by an AI, through a service called
          OpenRouter. The texts you type during a game are sent to it. Your
          email is not. Prompts only go to providers that do not keep them.
        </p>
        <p class="font-bold">
          Do not type personal information into the game.
        </p>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-lg font-bold">How long we keep your data</h2>
        <p>
          Your data is kept until you delete your account. The log of AI calls
          then keeps only anonymous figures, no longer linked to you.
        </p>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-lg font-bold">Delete your account</h2>
        <p>
          Go to
          <RouterLink to="/account" class="font-bold underline">
            My account</RouterLink
          >
          and confirm with your password. Your account, games and texts are
          deleted at once.
        </p>
      </section>
    </PaperCard>
  </div>
</template>