import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import App from '../App.vue';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY } from '../stores/auth.js';

// plans and imageUrl: "Logout" leads to the landing page.
vi.mock('../api/index.js', () => ({
  api: {
    me: vi.fn(),
    plans: vi.fn(),
    imageUrl: (fileName: string) => '/api/images/' + fileName,
  },
}));

enableAutoUnmount(afterEach);

// In the top bar of the app, where it is used.
async function mountApp(signedIn = true) {
  localStorage.clear();
  if (signedIn) localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/legal');
  const wrapper = mount(App, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  const toggle = () => wrapper.get('header button[aria-expanded]');
  const isOpen = () => {
    const shown = wrapper.get('header ul').isVisible();
    expect(toggle().attributes('aria-expanded')).toBe(String(shown));
    return shown;
  };
  const link = (href: string) =>
    wrapper.findAll('header a').find((a) => a.attributes('href') === href);
  return { wrapper, router, toggle, isOpen, link };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue([]);
  vi.mocked(api.me).mockResolvedValue({
    id: 'user-1',
    email: 'zoe@test.local',
    role: 'PLAYER',
    plan: 'FREE',
    simulatedFailure: null,
  });
});

describe('UserMenu (F10)', () => {
  it('PRIV-003: the email opens a menu that leads to the account page', async () => {
    const { wrapper, router, toggle, isOpen, link } = await mountApp();
    expect(toggle().text()).toBe('zoe@test.local');
    expect(isOpen()).toBe(false);

    await toggle().trigger('click');
    expect(isOpen()).toBe(true);
    expect(wrapper.findAll('header li').map((item) => item.text())).toEqual([
      'Profile',
      'My games',
      'Logout',
    ]);
    expect(link('/games')!.text()).toBe('My games');

    await link('/account')!.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/account');
    expect(isOpen()).toBe(false);
  });

  it('"Logout" ends the session and goes back to the home page', async () => {
    const { wrapper, router, toggle } = await mountApp();
    await toggle().trigger('click');

    await wrapper.get('header li button').trigger('click');
    await flushPromises();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(router.currentRoute.value.path).toBe('/');
    expect(wrapper.find('header ul').exists()).toBe(false);
    expect(wrapper.get('header').text()).toContain('Login');
  });

  it('a second click, Escape, a click outside or the focus leaving closes it', async () => {
    const { wrapper, toggle, isOpen, link } = await mountApp();
    await toggle().trigger('click');
    await toggle().trigger('click');
    expect(isOpen()).toBe(false);

    await toggle().trigger('click');
    await wrapper.get('header li a').trigger('keydown', { key: 'Escape' });
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(toggle().element);

    await toggle().trigger('click');
    await wrapper.get('header li').trigger('pointerdown');
    expect(isOpen()).toBe(true);
    await wrapper.get('main').trigger('pointerdown');
    expect(isOpen()).toBe(false);

    await toggle().trigger('click');
    await toggle().trigger('focusout', {
      relatedTarget: link('/account')!.element,
    });
    expect(isOpen()).toBe(true);
    await toggle().trigger('focusout', {
      relatedTarget: link('/plans')!.element,
    });
    expect(isOpen()).toBe(false);
  });

  it('PRIV-003: it stays usable when the user could not be loaded', async () => {
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { toggle, isOpen, link } = await mountApp();

    expect(toggle().text()).toBe('Profile');
    await toggle().trigger('click');
    expect(isOpen()).toBe(true);
    expect(link('/account')).toBeDefined();
  });

  it('a visitor has no menu', async () => {
    const { wrapper } = await mountApp(false);
    expect(wrapper.find('header ul').exists()).toBe(false);
    expect(wrapper.get('header').text()).toContain('Sign up');
  });
});
