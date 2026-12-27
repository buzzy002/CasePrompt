import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { CheckoutQuote, PlanView, UserView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, useAuthStore } from '../stores/auth.js';
import CheckoutView from './CheckoutView.vue';

vi.mock('../api/index.js', () => ({
  api: {
    plans: vi.fn(),
    me: vi.fn(),
    checkoutDiscount: vi.fn(),
    checkout: vi.fn(),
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

const PLAYER: UserView = {
  id: 'user-1',
  email: 'zoe@test.local',
  role: 'PLAYER',
  plan: 'FREE',
  simulatedFailure: null,
};

function quoteWith(fields: Partial<CheckoutQuote> = {}): CheckoutQuote {
  return {
    plan: 'PREMIUM',
    price: '7.50',
    discountPercent: 100,
    total: '0.00',
    currency: 'CHF',
    ...fields,
  };
}

async function mountPage() {
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/checkout');
  const wrapper = mount(CheckoutView, { global: { plugins: [pinia, router] } });
  await flushPromises();

  const total = () => wrapper.get('[aria-live="polite"]').text();
  const confirm = () =>
    wrapper.findAll('button').find((button) => button.text() === 'Confirm')!;
  async function apply(code: string): Promise<void> {
    await wrapper.get('input').setValue(code);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  }
  return { wrapper, router, total, confirm, apply };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue(PLANS);
  vi.mocked(api.me).mockResolvedValue(PLAYER);
});

describe('CheckoutView (F9)', () => {
  it('API-056, OPS-006: shows the plan and its price, with an empty code and no payment field', async () => {
    const { wrapper, total, confirm } = await mountPage();

    expect(wrapper.get('h2').text()).toBe('Inspector');
    expect(wrapper.text()).toContain('7.50 CHF');
    expect(total()).toContain('7.50');
    expect(wrapper.text()).toContain(
      'This is a school project: no payment is taken.',
    );
    // The discount code is the only field of the page.
    expect(wrapper.findAll('input, select, textarea')).toHaveLength(1);
    expect(wrapper.get('label').text()).toBe('Discount code');
    expect(wrapper.get('input').element.value).toBe('');
    expect(confirm().attributes('disabled')).toBeDefined();
    expect(wrapper.text()).not.toMatch(/FREE|PREMIUM/);
  });

  it('API-056: a valid code brings the total to 0 and enables "Confirm"', async () => {
    vi.mocked(api.checkoutDiscount).mockResolvedValue(quoteWith());
    const { total, confirm, apply } = await mountPage();

    await apply('WELCOME');

    expect(api.checkoutDiscount).toHaveBeenCalledExactlyOnceWith(
      'PREMIUM',
      'WELCOME',
    );
    expect(total()).toContain('0.00');
    expect(confirm().attributes('disabled')).toBeUndefined();
  });

  it('API-056: a total above 0 leaves "Confirm" disabled', async () => {
    vi.mocked(api.checkoutDiscount).mockResolvedValue(
      quoteWith({ discountPercent: 50, total: '3.75' }),
    );
    const { total, confirm, apply } = await mountPage();

    await apply('HALF');

    expect(total()).toContain('3.75');
    expect(confirm().attributes('disabled')).toBeDefined();
  });

  it('API-056: changing the code after "Apply" cancels the quote', async () => {
    vi.mocked(api.checkoutDiscount).mockResolvedValue(quoteWith());
    const { wrapper, total, confirm, apply } = await mountPage();
    await apply('WELCOME');

    await wrapper.get('input').setValue('WELCOME2');

    expect(total()).toContain('7.50');
    expect(confirm().attributes('disabled')).toBeDefined();
  });

  it.each([
    [400, 'INVALID_DISCOUNT_CODE', 'This discount code is not valid.'],
    [409, 'ALREADY_ON_PLAN', 'You already have this plan.'],
    [
      429,
      'TOO_MANY_REQUESTS',
      'Too many attempts. Wait a moment and try again.',
    ],
  ] as const)(
    'API-051: refused with %i %s, the code stays and the message is ours',
    async (status, code, message) => {
      vi.mocked(api.checkoutDiscount).mockRejectedValue(
        new ApiError(status, code, 'Developer text, never shown.'),
      );
      const { wrapper, confirm, apply } = await mountPage();

      await apply('NOPE');

      expect(wrapper.get('[role="alert"]').text()).toBe(message);
      expect(wrapper.text()).not.toContain('Developer text');
      expect(wrapper.get('input').element.value).toBe('NOPE');
      expect(confirm().attributes('disabled')).toBeDefined();
    },
  );

  it('API-026, OPS-006: "Confirm" sends the code, updates the user and goes back to the plans', async () => {
    vi.mocked(api.checkoutDiscount).mockResolvedValue(quoteWith());
    vi.mocked(api.checkout).mockResolvedValue({ ...PLAYER, plan: 'PREMIUM' });
    const { router, confirm, apply } = await mountPage();
    await apply('WELCOME');
    expect(api.checkout).not.toHaveBeenCalled();

    await confirm().trigger('click');
    await flushPromises();

    expect(api.checkout).toHaveBeenCalledExactlyOnceWith('PREMIUM', 'WELCOME');
    expect(useAuthStore().user?.plan).toBe('PREMIUM');
    expect(router.currentRoute.value.path).toBe('/plans');
  });

  it('API-051: a refused "Confirm" stays on the page and says why', async () => {
    vi.mocked(api.checkoutDiscount).mockResolvedValue(quoteWith());
    vi.mocked(api.checkout).mockRejectedValue(
      new ApiError(409, 'ALREADY_ON_PLAN', 'Developer text, never shown.'),
    );
    const { wrapper, router, confirm, apply } = await mountPage();
    await apply('WELCOME');

    await confirm().trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You already have this plan.',
    );
    expect(router.currentRoute.value.path).toBe('/checkout');
  });

  it('API-051: without the plans, only the error is shown', async () => {
    vi.mocked(api.plans).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Developer text');
  });
});
