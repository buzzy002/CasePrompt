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
    wrapper.findAll('[role="tab"]').find((item) => item.text() === name)!;
  return { wrapper, tab, api };
}

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('AdminView (F12)', () => {
  it('OPS-023: opens on the users and the simulated failure', async () => {
    const { wrapper, tab } = await mountPage();

    expect(tab('Users').attributes('aria-selected')).toBe('true');
    expect(wrapper.get('table').text()).toContain('player@caseprompt.local');
    expect(wrapper.text()).toContain('Simulated failure');
  });

  it('OPS-023: the Costs tab is there, without the users', async () => {
    const { wrapper, tab } = await mountPage();
    await tab('Costs').trigger('click');

    expect(tab('Costs').attributes('aria-selected')).toBe('true');
    expect(tab('Users').attributes('aria-selected')).toBe('false');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('the arrow keys go from one tab to the other', async () => {
    const { tab } = await mountPage();
    await tab('Users').trigger('keydown', { key: 'ArrowRight' });
    expect(tab('Costs').attributes('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Costs').element);

    await tab('Costs').trigger('keydown', { key: 'ArrowLeft' });
    expect(tab('Users').attributes('aria-selected')).toBe('true');
  });

  it('API-030, AI-063: the changes are still there after leaving the tab and coming back', async () => {
    const { wrapper, tab, api } = await mountPage();
    await wrapper
      .get('select[aria-label="Plan of player@caseprompt.local"]')
      .setValue('PREMIUM');
    await wrapper.findAll('input[type="radio"]')[1]!.setValue();
    await flushPromises();
    await tab('Costs').trigger('click');
    await tab('Users').trigger('click');
    await flushPromises();

    expect(
      wrapper.get<HTMLSelectElement>(
        'select[aria-label="Plan of player@caseprompt.local"]',
      ).element.value,
    ).toBe('PREMIUM');
    expect((await api.me()).simulatedFailure).toBe('TIMEOUT');
    expect(
      wrapper.findAll<HTMLInputElement>('input[type="radio"]')[1]!.element
        .checked,
    ).toBe(true);
  });
});
