import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { messageFor } from '../api/errorMessages.js';
import type { PlanView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY } from '../stores/auth.js';
import LandingView from './LandingView.vue';

vi.mock('../api/index.js', () => ({
  api: {
    plans: vi.fn(),
    imageUrl: (fileName: string) => '/api/images/' + fileName,
  },
}));

// Not the default names and prices: nothing about plans is hard-coded (API-025).
const PLANS: PlanView[] = [
  {
    plan: 'FREE',
    name: 'Beginner',
    gamesPerMonth: 4,
    price: '0.00',
    currency: 'CHF',
  },
  {
    plan: 'PREMIUM',
    name: 'Inspector',
    gamesPerMonth: 44,
    price: '7.50',
    currency: 'CHF',
  },
];

async function mountPage(signedIn = false) {
  localStorage.clear();
  if (signedIn) localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/');
  const wrapper = mount(LandingView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  const links = () =>
    wrapper.findAll('a').map((link) => link.attributes('href'));
  return { wrapper, links };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue(PLANS);
});

describe('LandingView (F11)', () => {
  it('PRIV-004: a visitor can sign up, log in and read the legal page', async () => {
    const { wrapper, links } = await mountPage();

    expect(links()).toEqual(['/register', '/login', '/legal']);
    expect(wrapper.text()).toContain('Welcome to CasePrompt.');
    expect(wrapper.text()).toContain('an AI game master');
  });

  it('PRIV-004: a signed-in player goes to the cases and to their games', async () => {
    const { wrapper, links } = await mountPage(true);

    expect(links()).toEqual(['/cases', '/games', '/legal']);
    expect(wrapper.text()).toContain('Welcome back.');
  });

  it('OPS-005, API-025, API-055: shows both plans as the API sends them, and no payment', async () => {
    const { wrapper } = await mountPage();

    const text = wrapper.text();
    for (const part of ['Beginner', '4 games', '0.00 CHF']) {
      expect(text).toContain(part);
    }
    for (const part of ['Inspector', '44 games', '7.50 CHF']) {
      expect(text).toContain(part);
    }
    expect(text).toContain('Every new account starts with Beginner.');
    expect(text).toContain('This is a school project: no payment is taken.');
    expect(text).not.toMatch(/FREE|PREMIUM/);
  });

  it('API-051: when the plans cannot be loaded, the rest of the page stays', async () => {
    vi.mocked(api.plans).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { wrapper, links } = await mountPage();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      messageFor('INTERNAL_ERROR'),
    );
    expect(wrapper.text()).not.toContain('Developer text');
    expect(wrapper.text()).not.toContain('Every new account');
    expect(links()).toContain('/register');
  });

  it('API-041: the photo comes from the API, and is left out when it is missing', async () => {
    const { wrapper } = await mountPage();
    const photo = wrapper.get('figure img');
    expect(photo.attributes('src')).toMatch(/^\/api\/images\//);
    expect(photo.attributes('alt')).not.toBe('');

    await photo.trigger('error');
    expect(wrapper.find('figure').exists()).toBe(false);
    expect(wrapper.get('h1').text()).toContain('Solve the case.');
  });
});
