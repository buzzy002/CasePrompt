import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { ApiError } from '../../api/client.js';
import { api } from '../../api/index.js';
import type { AiFailureKind, UserView } from '../../api/types.js';
import {
  TOKEN_KEY,
  setSessionExpiredHandler,
  useAuthStore,
} from '../../stores/auth.js';
import SimulatedFailureSwitch from './SimulatedFailureSwitch.vue';

vi.mock('../../api/index.js', () => ({
  api: { me: vi.fn(), setSimulatedFailure: vi.fn() },
}));

function admin(simulatedFailure: AiFailureKind | null): UserView {
  return {
    id: 'admin-1',
    email: 'admin@test.local',
    role: 'ADMINISTRATOR',
    plan: 'FREE',
    simulatedFailure,
  };
}

async function mountSwitch() {
  const wrapper = mount(SimulatedFailureSwitch, { attachTo: document.body });
  await flushPromises();
  const radio = (label: string) =>
    wrapper
      .findAll('label')
      .find((option) => option.text() === label)!
      .get('input');
  // The label of the chosen option, or undefined when none is.
  const chosen = () =>
    wrapper
      .findAll('label')
      .find((option) => option.get('input').element.checked)
      ?.text();
  const applyButton = () => wrapper.get('button[type="submit"]');
  const apply = async (label: string) => {
    await radio(label).setValue();
    await wrapper.get('form').trigger('submit');
  };
  return { wrapper, radio, chosen, apply, applyButton };
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  setActivePinia(createPinia());
});

afterEach(() => {
  document.body.innerHTML = '';
  setSessionExpiredHandler(null);
});

describe('SimulatedFailureSwitch (F12)', () => {
  it('AI-063: offers Off and the four failures, and says whose games they apply to', async () => {
    vi.mocked(api.me).mockResolvedValue(admin(null));
    const { wrapper, chosen } = await mountSwitch();

    expect(wrapper.findAll('label').map((label) => label.text())).toEqual([
      'Off',
      'Timeout',
      'Unavailable',
      'Credit exhausted',
      'Unusable answer',
    ]);
    expect(chosen()).toBe('Off');
    expect(wrapper.text()).toContain(
      'Applies only to your own games, for demos.',
    );
  });

  it('API-031, OPS-023: on load, shows the value of me(), not the one the store remembers', async () => {
    useAuthStore().user = admin('TIMEOUT');
    vi.mocked(api.me).mockResolvedValue(admin('CREDIT_EXHAUSTED'));
    const { chosen } = await mountSwitch();

    expect(chosen()).toBe('Credit exhausted');
  });

  it('OPS-023: shows no option as chosen while the value is not known', async () => {
    vi.mocked(api.me).mockReturnValue(new Promise(() => {}));
    const { wrapper } = await mountSwitch();

    expect(wrapper.find('input').exists()).toBe(false);
  });

  it.each([
    ['Timeout', 'TIMEOUT'],
    ['Unavailable', 'UNAVAILABLE'],
    ['Credit exhausted', 'CREDIT_EXHAUSTED'],
    ['Unusable answer', 'UNUSABLE'],
  ] as const)('API-031: %s sends %s', async (label, kind) => {
    vi.mocked(api.me).mockResolvedValue(admin(null));
    vi.mocked(api.setSimulatedFailure).mockResolvedValue({ kind });
    const { apply, chosen } = await mountSwitch();

    await apply(label);
    await flushPromises();

    expect(api.setSimulatedFailure).toHaveBeenCalledExactlyOnceWith(kind);
    expect(chosen()).toBe(label);
    expect(useAuthStore().user?.simulatedFailure).toBe(kind);
  });

  it('API-031: picking an option sends nothing until "Apply"', async () => {
    vi.mocked(api.me).mockResolvedValue(admin(null));
    vi.mocked(api.setSimulatedFailure).mockResolvedValue({ kind: 'TIMEOUT' });
    const { wrapper, radio, applyButton } = await mountSwitch();
    expect(applyButton().attributes('disabled')).toBeDefined();

    await radio('Unavailable').setValue();
    await radio('Timeout').setValue();
    expect(api.setSimulatedFailure).not.toHaveBeenCalled();
    expect(applyButton().attributes('disabled')).toBeUndefined();

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(api.setSimulatedFailure).toHaveBeenCalledExactlyOnceWith('TIMEOUT');
    expect(applyButton().attributes('disabled')).toBeDefined();
  });

  it('API-031: Off sends null', async () => {
    vi.mocked(api.me).mockResolvedValue(admin('TIMEOUT'));
    vi.mocked(api.setSimulatedFailure).mockResolvedValue({ kind: null });
    const { apply, chosen } = await mountSwitch();

    await apply('Off');
    await flushPromises();

    expect(api.setSimulatedFailure).toHaveBeenCalledExactlyOnceWith(null);
    expect(chosen()).toBe('Off');
  });

  it('API-031: after a change, shows the value returned by the API', async () => {
    vi.mocked(api.me).mockResolvedValue(admin(null));
    vi.mocked(api.setSimulatedFailure).mockResolvedValue({ kind: 'UNUSABLE' });
    const { apply, chosen } = await mountSwitch();

    await apply('Timeout');
    await flushPromises();

    expect(chosen()).toBe('Unusable answer');
  });

  it('API-051: after a failure, shows the old value again and the fixed message', async () => {
    vi.mocked(api.me).mockResolvedValue(admin('UNAVAILABLE'));
    let refuse!: (error: Error) => void;
    vi.mocked(api.setSimulatedFailure).mockReturnValue(
      new Promise((_, reject) => (refuse = reject)),
    );
    const { wrapper, apply, chosen } = await mountSwitch();

    await apply('Off');
    expect(wrapper.get('fieldset').element.disabled).toBe(true);
    refuse(new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'));
    await flushPromises();

    expect(chosen()).toBe('Unavailable');
    expect(wrapper.get('fieldset').element.disabled).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Try again.',
    );
  });

  it('API-051: a value that cannot be read shows the fixed message and no option', async () => {
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountSwitch();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Try again.',
    );
    expect(wrapper.find('input').exists()).toBe(false);
  });

  it('API-002: an expired session goes back to the login page', async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    vi.mocked(api.me).mockResolvedValue(admin(null));
    vi.mocked(api.setSimulatedFailure).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Token expired.'),
    );
    const { apply } = await mountSwitch();

    await apply('Timeout');
    await flushPromises();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionExpired).toHaveBeenCalledOnce();
  });
});
