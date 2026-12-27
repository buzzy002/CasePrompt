import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { messageFor } from '../api/errorMessages.js';
import type { PlanView, UserView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, useAuthStore } from '../stores/auth.js';
import AccountView from './AccountView.vue';

vi.mock('../api/index.js', () => ({
  api: { plans: vi.fn(), me: vi.fn(), deleteMe: vi.fn() },
}));

enableAutoUnmount(afterEach);

// Not the default names: nothing about plans is hard-coded (API-025).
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
  plan: 'PREMIUM',
  simulatedFailure: null,
};

// Spaces around it: a password is never trimmed (section 0).
const PASSWORD = '  typed password ';

const DEVELOPER_TEXT = 'Developer text, never shown.';

async function mountPage() {
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/account');
  const wrapper = mount(AccountView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();

  const button = (text: string) =>
    wrapper.findAll('button').find((item) => item.text() === text);
  async function askToDelete(password = PASSWORD): Promise<void> {
    await wrapper.get('input').setValue(password);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  }
  async function confirm(): Promise<void> {
    await button('Yes, delete it')!.trigger('click');
    await flushPromises();
  }
  return { wrapper, router, button, askToDelete, confirm };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue(PLANS);
  vi.mocked(api.me).mockResolvedValue(PLAYER);
});

describe('AccountView (F10)', () => {
  it('API-055: shows the email and the name of the plan, with a link to the plans', async () => {
    const { wrapper } = await mountPage();

    expect(wrapper.text()).toContain('zoe@test.local');
    expect(wrapper.text()).toContain('Inspector');
    expect(wrapper.text()).not.toMatch(/FREE|PREMIUM|Beginner/);
    expect(wrapper.get('a').attributes('href')).toBe('/plans');
  });

  it('PRIV-004: leads to the legal page', async () => {
    const { wrapper } = await mountPage();
    expect(wrapper.get('footer a').attributes('href')).toBe('/legal');
  });

  it('PRIV-003: nothing is sent before the confirmation, and "Keep my account" cancels', async () => {
    const { wrapper, button, askToDelete } = await mountPage();
    expect(button('Delete my account')!.attributes('disabled')).toBeDefined();
    await wrapper.get('form').trigger('submit');
    expect(button('Yes, delete it')).toBeUndefined();

    await askToDelete();
    expect(document.activeElement?.textContent?.trim()).toBe(
      'Delete your account for good?',
    );

    await button('Keep my account')!.trigger('click');
    expect(button('Yes, delete it')).toBeUndefined();
    expect(button('Delete my account')).toBeDefined();
    expect(api.deleteMe).not.toHaveBeenCalled();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-1');
  });

  it('API-021, PRIV-003: deletes with the password as typed, then logs out and goes to /', async () => {
    vi.mocked(api.deleteMe).mockResolvedValue(undefined);
    const { router, askToDelete, confirm } = await mountPage();

    await askToDelete();
    await confirm();

    expect(api.deleteMe).toHaveBeenCalledExactlyOnceWith(PASSWORD);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(useAuthStore().isLoggedIn).toBe(false);
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('API-021: a second click while the deletion runs sends nothing more', async () => {
    vi.mocked(api.deleteMe).mockReturnValue(new Promise(() => {}));
    const { button, askToDelete } = await mountPage();
    await askToDelete();

    const yes = button('Yes, delete it')!;
    // Twice in a row, before the button is drawn as disabled.
    yes.element.click();
    yes.element.click();
    await flushPromises();

    expect(api.deleteMe).toHaveBeenCalledTimes(1);
    expect(button('Deleting…')!.attributes('disabled')).toBeDefined();
    expect(button('Keep my account')!.attributes('disabled')).toBeDefined();
  });

  it('API-021, API-051: a wrong password shows the fixed message and keeps the player signed in', async () => {
    vi.mocked(api.deleteMe).mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', DEVELOPER_TEXT),
    );
    const { wrapper, router, button, askToDelete, confirm } = await mountPage();

    await askToDelete('wrong');
    await confirm();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      messageFor('INVALID_CREDENTIALS'),
    );
    expect(wrapper.text()).not.toContain(DEVELOPER_TEXT);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-1');
    expect(router.currentRoute.value.path).toBe('/account');

    // A new try asks for the confirmation again, without the old message.
    await askToDelete();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(button('Yes, delete it')).toBeDefined();
    expect(api.deleteMe).toHaveBeenCalledTimes(1);
  });

  it('SEC-006: an expired session during the deletion logs out', async () => {
    vi.mocked(api.deleteMe).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', DEVELOPER_TEXT),
    );
    const { askToDelete, confirm } = await mountPage();

    await askToDelete();
    await confirm();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('API-051, PRIV-003: when the plans cannot be loaded, the account can still be deleted', async () => {
    vi.mocked(api.plans).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', DEVELOPER_TEXT),
    );
    const { wrapper, button, askToDelete } = await mountPage();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      messageFor('INTERNAL_ERROR'),
    );
    expect(wrapper.text()).not.toMatch(/FREE|PREMIUM/);
    await askToDelete();
    expect(button('Yes, delete it')).toBeDefined();
  });
});
