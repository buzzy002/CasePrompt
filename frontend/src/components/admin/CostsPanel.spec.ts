import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { ApiError } from '../../api/client.js';
import type { CostsPerDay, CostsReport } from '../../api/endpoints.js';
import { api } from '../../api/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../../stores/auth.js';
import CostsPanel from './CostsPanel.vue';

vi.mock('../../api/index.js', () => ({
  api: { costs: vi.fn(), plans: vi.fn() },
}));

function day(date: string, fields: Partial<CostsPerDay> = {}): CostsPerDay {
  return {
    date,
    calls: 0,
    failedCalls: 0,
    tokensIn: 0,
    tokensOut: 0,
    costEur: '0.00000000',
    ...fields,
  };
}

const report: CostsReport = {
  totals: {
    calls: 1234,
    failedCalls: 7,
    tokensIn: 56789,
    tokensOut: 4321,
    // More digits than a float keeps: it must come out unchanged.
    costEur: '12345678901.12345670',
  },
  // Oldest first, as the API sends them (OPS-022).
  perDay: [
    day('2026-12-01'),
    day('2026-12-02', {
      calls: 9,
      failedCalls: 2,
      tokensIn: 1500,
      tokensOut: 80,
      costEur: '0.00011610',
    }),
  ],
  // Most expensive first (OPS-022).
  perPlayer: [
    {
      userId: 'zoe',
      email: 'zoe@test.local',
      plan: 'PREMIUM',
      gamesStarted: 3,
      calls: 8,
      costEur: '0.00010000',
    },
    {
      userId: null,
      email: null,
      plan: null,
      gamesStarted: 0,
      calls: 1,
      costEur: '0.00001610',
    },
  ],
};

async function mountPanel() {
  const wrapper = mount(CostsPanel);
  await flushPromises();
  const table = (name: string) =>
    wrapper
      .findAll(`[data-test="${name}"] tbody tr`)
      .map((line) => line.findAll('th, td').map((cell) => cell.text()));
  return { wrapper, table };
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  setActivePinia(createPinia());
  vi.mocked(api.costs).mockResolvedValue(report);
  // Not the default name: the component must read it from the API.
  vi.mocked(api.plans).mockResolvedValue([
    {
      plan: 'PREMIUM',
      name: 'Inspector',
      gamesPerMonth: 30,
      price: '4.99',
      currency: 'EUR',
    },
  ]);
});

afterEach(() => {
  setSessionExpiredHandler(null);
});

describe('CostsPanel (F13)', () => {
  it('OPS-022, API-006: shows the totals, with the amount exactly as received', async () => {
    const { wrapper } = await mountPanel();

    const totals = wrapper
      .findAll('dl > div')
      .map((item) => [item.get('dt').text(), item.get('dd').text()]);
    expect(totals).toEqual([
      ['Calls', '1,234'],
      ['Failed calls', '7'],
      ['Tokens in', '56,789'],
      ['Tokens out', '4,321'],
      ['Cost', '12345678901.12345670 €'],
    ]);
  });

  it('OPS-022: one line per day, the most recent first, days without calls included', async () => {
    const { table } = await mountPanel();

    expect(table('per-day')).toEqual([
      ['2026-12-02', '9', '2', '1,500', '80', '0.00011610 €'],
      ['2026-12-01', '0', '0', '0', '0', '0.00000000 €'],
    ]);
  });

  it('OPS-022, API-055: one line per player in the order received, deleted accounts included', async () => {
    const { wrapper, table } = await mountPanel();

    expect(table('per-player')).toEqual([
      ['zoe@test.local', 'Inspector', '3', '8', '0.00010000 €'],
      ['Deleted account', '–', '0', '1', '0.00001610 €'],
    ]);
    expect(wrapper.text()).not.toContain('PREMIUM');
  });

  it('OPS-022: says so when nobody made a call', async () => {
    vi.mocked(api.costs).mockResolvedValue({ ...report, perPlayer: [] });
    const { wrapper } = await mountPanel();

    expect(wrapper.text()).toContain('No calls on these days.');
  });

  it('OPS-020: opens with the default range of the API, and says which one it is', async () => {
    const { wrapper } = await mountPanel();

    expect(api.costs).toHaveBeenCalledExactlyOnceWith('', '');
    expect(wrapper.get('[data-test="range"]').text()).toContain(
      'From 2026-12-01 to 2026-12-02',
    );
  });

  it('OPS-020: Show asks for the two days typed', async () => {
    const { wrapper } = await mountPanel();
    const [from, to] = wrapper.findAll('input[type="date"]');
    await from!.setValue('2026-11-05');
    await to!.setValue('2026-11-20');
    expect(api.costs).toHaveBeenCalledOnce();
    expect(wrapper.get('button').element.disabled).toBe(false);
    vi.mocked(api.costs).mockReturnValueOnce(new Promise(() => {}));
    await wrapper.get('form').trigger('submit');

    expect(api.costs).toHaveBeenLastCalledWith('2026-11-05', '2026-11-20');
    expect(wrapper.get('button').element.disabled).toBe(true);
  });

  it('OPS-020, API-051: a refused range shows the fixed message and keeps the days typed', async () => {
    const { wrapper } = await mountPanel();
    const [from] = wrapper.findAll<HTMLInputElement>('input[type="date"]');
    vi.mocked(api.costs).mockRejectedValueOnce(
      new ApiError(400, 'VALIDATION_FAILED', 'Developer text, never shown.'),
    );
    await from!.setValue('2030-01-01');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Please check what you entered.',
    );
    expect(from!.element.value).toBe('2030-01-01');
    // The figures still on screen say which days they are about.
    expect(wrapper.get('[data-test="range"]').text()).toContain('2026-12-01');

    // The message goes away with the next range that works.
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('API-002: an expired session goes back to the login page', async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    vi.mocked(api.costs).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Token expired.'),
    );
    await mountPanel();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionExpired).toHaveBeenCalledOnce();
  });
});
