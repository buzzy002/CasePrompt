import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { PlanView, UserView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../stores/auth.js';
import PlansView from './PlansView.vue';

vi.mock('../api/index.js', () => ({
  api: { plans: vi.fn(), me: vi.fn() },
}));

// Not the default names, limits and prices: nothing about plans is hard-coded (API-025).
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

function userWith(plan: UserView['plan']): UserView {
  return {
    id: 'user-1',
    email: 'zoe@test.local',
    role: 'PLAYER',
    plan,
    simulatedFailure: null,
  };
}

async function mountPage(signedIn = true) {
  localStorage.clear();
  if (signedIn) localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/plans');
  const wrapper = mount(PlansView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  // One entry per plan: the text of its card.
  const cards = () =>
    wrapper.findAll('h2').map((title) => title.element.parentElement!);
  return { wrapper, cards };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue(PLANS);
  vi.mocked(api.me).mockResolvedValue(userWith('FREE'));
});

afterEach(() => setSessionExpiredHandler(null));

describe('PlansView (F9)', () => {
  it('API-025, API-055: shows the plans as the API sends them, never their enum value', async () => {
    const { wrapper, cards } = await mountPage();

    expect(cards()).toHaveLength(2);
    expect(cards()[0]!.textContent).toContain('Beginner');
    expect(cards()[0]!.textContent).toContain('4 games per month');
    expect(cards()[0]!.textContent).toContain('0.00 CHF');
    expect(cards()[1]!.textContent).toContain('Inspector');
    expect(cards()[1]!.textContent).toContain('44 games per month');
    expect(cards()[1]!.textContent).toContain('7.50 CHF');
    expect(wrapper.text()).not.toMatch(/FREE|PREMIUM/);
  });

  it('OPS-005: a free player sees their plan, and "Upgrade" goes to the checkout page', async () => {
    const { wrapper, cards } = await mountPage();

    expect(cards()[0]!.textContent).toContain('Current plan');
    expect(cards()[1]!.textContent).not.toContain('Current plan');
    expect(wrapper.findAll('a').map((link) => link.attributes('href'))).toEqual(
      ['/checkout', '/legal'],
    );
    expect(wrapper.get('a').text()).toBe('Upgrade');
    expect(wrapper.get('footer').text()).toContain('no payment is taken');
  });

  it('API-026: a player who already has the paid plan has nothing to upgrade', async () => {
    vi.mocked(api.me).mockResolvedValue(userWith('PREMIUM'));
    const { wrapper, cards } = await mountPage();

    expect(cards()[0]!.textContent).not.toContain('Current plan');
    expect(cards()[1]!.textContent).toContain('Current plan');
    expect(wrapper.text()).not.toContain('Upgrade');
  });

  it('API-025: a visitor sees the plans, with no current one', async () => {
    const { wrapper, cards } = await mountPage(false);

    expect(cards()).toHaveLength(2);
    expect(wrapper.text()).not.toContain('Current plan');
    expect(api.me).not.toHaveBeenCalled();
  });

  it('API-025: an expired session still shows the plans, without leaving the page', async () => {
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Developer text, never shown.'),
    );
    // What sends the player to /login (API-002).
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    const { cards } = await mountPage();

    expect(api.me).toHaveBeenCalled();
    expect(cards()).toHaveLength(2);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('API-051: a failed load shows the message of the code, not the text of the API', async () => {
    vi.mocked(api.plans).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.get('[role="alert"]').text()).not.toBe('');
    expect(wrapper.text()).not.toContain('Developer text');
  });
});
