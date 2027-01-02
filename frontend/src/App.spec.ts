import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import App from './App.vue';
import { api } from './api/index.js';
import type { Role } from './api/types.js';
import { createAppRouter } from './router/index.js';
import { TOKEN_KEY } from './stores/auth.js';

// plans and imageUrl: "Logout" leads to the landing page.
vi.mock('./api/index.js', () => ({
  api: {
    me: vi.fn(),
    plans: vi.fn(),
    imageUrl: (fileName: string) => '/api/images/' + fileName,
  },
}));

async function mountApp(role: Role | null) {
  localStorage.clear();
  if (role) {
    localStorage.setItem(TOKEN_KEY, 'token-1');
    vi.mocked(api.me).mockResolvedValue({
      id: 'user-1',
      email: 'someone@test.local',
      role,
      plan: 'FREE',
      simulatedFailure: null,
    });
  }
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/legal');
  const wrapper = mount(App, { global: { plugins: [pinia, router] } });
  await flushPromises();
  const links = () =>
    wrapper.findAll('header a').map((link) => link.attributes('href'));
  return { wrapper, router, links };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.plans).mockResolvedValue([]);
});

describe('App: the Admin link (F12)', () => {
  it('OPS-023: an administrator sees it, until they log out', async () => {
    const { wrapper, links } = await mountApp('ADMINISTRATOR');
    expect(links()).toContain('/admin');

    // In the menu of F10, after the button that opens it.
    const logout = wrapper
      .findAll('header button')
      .find((button) => button.text() === 'Logout');
    await logout!.trigger('click');
    await flushPromises();
    expect(links()).not.toContain('/admin');
  });

  it.each(['PLAYER', null] as const)(
    'OPS-023: it is hidden from %s',
    async (role) => {
      const { links } = await mountApp(role);
      expect(links()).toContain('/cases');
      expect(links()).not.toContain('/admin');
    },
  );
});

// DESIGN.md, sections 5 and 9. The colours and the blinking are in style.css.
describe('App: the top bar (N4)', () => {
  it('N4: the "_" of the logo is decoration, hidden from screen readers', async () => {
    const { wrapper } = await mountApp(null);
    const logo = wrapper.get('header a');
    expect(logo.text()).toBe('CasePrompt_');
    expect(logo.get('[aria-hidden="true"]').text()).toBe('_');
  });

  it.each(['/plans', '/games'])(
    'N4: %s is marked as the current page, and only it',
    async (path) => {
      const { wrapper, router } = await mountApp('PLAYER');
      expect(wrapper.find('header nav [aria-current]').exists()).toBe(false);

      await router.push(path);
      await flushPromises();
      const current = wrapper.findAll('header nav [aria-current="page"]');
      expect(current.map((link) => link.attributes('href'))).toEqual([path]);
    },
  );
});
