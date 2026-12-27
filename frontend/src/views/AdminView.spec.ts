import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import AdminView from './AdminView.vue';

// The real mock API, without its delay, signed in as the administrator.
vi.mock('../api/index.js', async () => {
  const { createMockApi } = await import('../api/mock/endpoints.mock.js');
  return { api: createMockApi({ latencyMs: 0 }) };
});

async function mountPage() {
  const { api } = await import('../api/index.js');
  const { DEMO_ADMIN_EMAIL } = await import('../api/mock/data.js');
  const { useAuthStore } = await import('../stores/auth.js');
  await useAuthStore().login(DEMO_ADMIN_EMAIL, 'any-mock-value');
  const wrapper = mount(AdminView, { attachTo: document.body });
  await flushPromises();
  const tab = (name: string) =>
    wrapper
      .findAll('[aria-label="Admin sections"] button')
      .find((item) => item.text() === name)!;
  return { wrapper, tab, api };
}

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('AdminView (F12, F13)', () => {
  it('OPS-023: opens on the users and the simulated failure', async () => {
    const { wrapper, tab } = await mountPage();

    expect(tab('Users').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('table').text()).toContain('player@caseprompt.local');
    expect(wrapper.text()).toContain('Simulated failure');
  });

  it('OPS-023: the Costs tab shows the figures, without the users', async () => {
    const { wrapper, tab } = await mountPage();
    await tab('Costs').trigger('click');
    await flushPromises();

    expect(tab('Costs').attributes('aria-pressed')).toBe('true');
    expect(tab('Users').attributes('aria-pressed')).toBe('false');
    expect(wrapper.findAll('h2').map((title) => title.text())).toEqual([
      'Costs',
      'Per player',
      'Per day',
    ]);
    // The mock's own rows.
    expect(wrapper.get('[data-test="per-player"]').text()).toContain('Rookie');
  });

  it('OPS-023: the Call log tab shows the calls', async () => {
    const { wrapper, tab } = await mountPage();
    await tab('Call log').trigger('click');
    await flushPromises();

    expect(wrapper.findAll('h2').map((title) => title.text())).toEqual([
      'Call log',
    ]);
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
  });

  it('API-030, AI-063: the changes are still there after leaving the tab and coming back', async () => {
    const { wrapper, tab, api } = await mountPage();
    const plan = () =>
      wrapper.get('button[aria-label="Plan of player@caseprompt.local"]');
    const before = plan().text();
    await plan().trigger('click');
    await wrapper
      .get('tbody [role="option"][aria-selected="false"]')
      .trigger('click');
    await wrapper.findAll('input[type="radio"]')[1]!.setValue();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await tab('Costs').trigger('click');
    await tab('Users').trigger('click');
    await flushPromises();

    expect(plan().text()).not.toBe(before);
    expect((await api.listUsers())[0]!.plan).toBe('PREMIUM');
    expect((await api.me()).simulatedFailure).toBe('TIMEOUT');
    expect(
      wrapper.findAll<HTMLInputElement>('input[type="radio"]')[1]!.element
        .checked,
    ).toBe(true);
  });
});
