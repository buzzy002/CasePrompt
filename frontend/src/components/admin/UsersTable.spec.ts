import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { ApiError } from '../../api/client.js';
import type { AdminUserRow } from '../../api/endpoints.js';
import { api } from '../../api/index.js';
import type { PlanView } from '../../api/types.js';
import {
  TOKEN_KEY,
  setSessionExpiredHandler,
  useAuthStore,
} from '../../stores/auth.js';
import UsersTable from './UsersTable.vue';

vi.mock('../../api/index.js', () => ({
  api: { listUsers: vi.fn(), patchUser: vi.fn(), plans: vi.fn() },
}));

function row(id: string, fields: Partial<AdminUserRow> = {}): AdminUserRow {
  return {
    id,
    email: `${id}@test.local`,
    role: 'PLAYER',
    plan: 'FREE',
    createdAt: '2026-12-01T09:00:00.000Z',
    ...fields,
  };
}

// Not the default names: the component must read them from the API.
const plans: PlanView[] = [
  {
    plan: 'FREE',
    name: 'Trainee',
    gamesPerMonth: 3,
    price: '0.00',
    currency: 'EUR',
  },
  {
    plan: 'PREMIUM',
    name: 'Inspector',
    gamesPerMonth: 30,
    price: '4.99',
    currency: 'EUR',
  },
];

async function mountTable() {
  const wrapper = mount(UsersTable, { attachTo: document.body });
  await flushPromises();
  return {
    wrapper,
    rows: () => wrapper.findAll('tbody tr').map((line) => line.text()),
    selects: () => wrapper.findAll('[role="combobox"]'),
    // Opens the list of a row and picks a plan by its name.
    pick: async (index: number, name: string) => {
      const line = wrapper.findAll('tbody tr')[index]!;
      await line.get('[role="combobox"]').trigger('click');
      await line
        .findAll('[role="option"]')
        .find((option) => option.text() === name)!
        .trigger('click');
    },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  setActivePinia(createPinia());
  vi.mocked(api.plans).mockResolvedValue(plans);
  vi.mocked(api.listUsers).mockResolvedValue([
    row('zoe', { plan: 'PREMIUM' }),
    row('adam', {
      role: 'ADMINISTRATOR',
      createdAt: '2026-11-30T09:00:00.000Z',
    }),
  ]);
});

afterEach(() => {
  document.body.innerHTML = '';
  setSessionExpiredHandler(null);
});

describe('UsersTable (F12)', () => {
  it('OPS-023, API-032: lists every user in the order received, with email, role, plan and date', async () => {
    const { rows, selects } = await mountTable();

    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toContain('zoe@test.local');
    expect(rows()[0]).toContain('Player');
    expect(rows()[0]).toContain('1 Dec 2026');
    expect(rows()[1]).toContain('adam@test.local');
    expect(rows()[1]).toContain('Administrator');
    expect(rows()[1]).toContain('30 Nov 2026');
    expect(selects().map((select) => select.text())).toEqual([
      'Inspector',
      'Trainee',
    ]);
  });

  it('API-025, API-055: the plan names come from the API, and no enum value is on screen', async () => {
    const { wrapper } = await mountTable();

    const names = wrapper
      .get('tbody tr')
      .findAll('[role="option"]')
      .map((option) => option.text());
    expect(names).toEqual(['Trainee', 'Inspector']);
    expect(wrapper.text()).not.toMatch(/FREE|PREMIUM|PLAYER|ADMINISTRATOR/);
  });

  it('API-030: picking a plan changes that user only, and shows the plan the API returned', async () => {
    vi.mocked(api.patchUser).mockResolvedValue(
      row('adam', { plan: 'PREMIUM' }),
    );
    const { wrapper, selects, pick } = await mountTable();

    await pick(1, 'Inspector');
    await flushPromises();

    expect(api.patchUser).toHaveBeenCalledExactlyOnceWith('adam', 'PREMIUM');
    expect(selects()[1]!.text()).toBe('Inspector');
    expect(selects()[0]!.text()).toBe('Inspector');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('API-030: only the row being saved is disabled', async () => {
    vi.mocked(api.patchUser).mockReturnValue(new Promise(() => {}));
    const { selects, pick } = await mountTable();

    await pick(1, 'Inspector');

    expect(
      selects().map((select) => select.attributes('disabled') !== undefined),
    ).toEqual([false, true]);
  });

  it('API-051: after a failure the row shows the old plan again and the fixed message', async () => {
    vi.mocked(api.patchUser).mockRejectedValueOnce(
      new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
    );
    const { wrapper, rows, selects, pick } = await mountTable();

    await pick(1, 'Inspector');
    await flushPromises();

    expect(selects()[1]!.text()).toBe('Trainee');
    expect(selects()[1]!.attributes('disabled')).toBeUndefined();
    expect(rows()[1]).toContain('Something went wrong. Try again.');
    expect(rows()[0]).not.toContain('Something went wrong');
    expect(wrapper.text()).not.toContain('Developer text');

    // The message goes away with the next successful change.
    vi.mocked(api.patchUser).mockResolvedValue(
      row('adam', { plan: 'PREMIUM' }),
    );
    await pick(1, 'Inspector');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('OPS-004: changing their own plan also updates the signed-in administrator', async () => {
    vi.mocked(api.patchUser).mockResolvedValue(
      row('adam', { plan: 'PREMIUM' }),
    );
    const auth = useAuthStore();
    auth.user = {
      id: 'adam',
      email: 'adam@test.local',
      role: 'ADMINISTRATOR',
      plan: 'FREE',
      simulatedFailure: 'TIMEOUT',
    };
    const { pick } = await mountTable();

    await pick(1, 'Inspector');
    await flushPromises();

    expect(auth.user.plan).toBe('PREMIUM');
    expect(auth.user.simulatedFailure).toBe('TIMEOUT');
  });

  it('API-051: a list that cannot be loaded shows the fixed message', async () => {
    vi.mocked(api.listUsers).mockRejectedValue(
      new ApiError(403, 'FORBIDDEN', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountTable();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You are not allowed to do this.',
    );
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it.each(['load', 'save'])(
    'API-002: an expired session goes back to the login page (%s)',
    async (when) => {
      const sessionExpired = vi.fn();
      setSessionExpiredHandler(sessionExpired);
      const expired = new ApiError(401, 'UNAUTHENTICATED', 'Token expired.');
      if (when === 'load') vi.mocked(api.listUsers).mockRejectedValue(expired);
      vi.mocked(api.patchUser).mockRejectedValue(expired);
      const { pick } = await mountTable();
      if (when === 'save') {
        await pick(1, 'Inspector');
        await flushPromises();
      }

      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
      expect(sessionExpired).toHaveBeenCalledOnce();
    },
  );
});
