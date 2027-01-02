import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { ApiError } from '../../api/client.js';
import type { CallRow } from '../../api/endpoints.js';
import { api } from '../../api/index.js';
import type { AiFailureKind } from '../../api/types.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../../stores/auth.js';
import CallLog from './CallLog.vue';

vi.mock('../../api/index.js', () => ({ api: { calls: vi.fn() } }));

function call(id: string, fields: Partial<CallRow> = {}): CallRow {
  return {
    id,
    createdAt: '2026-12-02T23:30:05.000Z',
    userEmail: `${id}@test.local`,
    gameId: 'game-1',
    phase: 'INVESTIGATION',
    model: 'example/model',
    tokensIn: 1850,
    tokensOut: 140,
    costUsd: '0.00027900',
    costEur: '0.00023994',
    durationMs: 1980,
    success: true,
    failureKind: null,
    httpStatus: 200,
    simulated: false,
    ...fields,
  };
}

function failure(kind: AiFailureKind, fields: Partial<CallRow> = {}): CallRow {
  return call('someone', {
    success: false,
    failureKind: kind,
    tokensIn: null,
    tokensOut: null,
    costUsd: null,
    costEur: null,
    httpStatus: null,
    ...fields,
  });
}

async function mountLog() {
  const wrapper = mount(CallLog);
  await flushPromises();
  const rows = () =>
    wrapper.findAll('tbody tr').map((line) =>
      line.findAll('td').map((cell) =>
        // The lines of a cell are separate blocks: a space stands for the line break.
        cell.element.childElementCount > 0
          ? [...cell.element.children]
              .map((block) => block.textContent.trim())
              .join(' ')
          : cell.text(),
      ),
    );
  const more = () => wrapper.find('button');
  return { wrapper, rows, more };
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  setActivePinia(createPinia());
});

afterEach(() => {
  setSessionExpiredHandler(null);
});

describe('CallLog (F13)', () => {
  it('OPS-013, API-006: shows a call, with its date in UTC and its amounts exactly as received', async () => {
    vi.mocked(api.calls).mockResolvedValue({
      rows: [call('zoe', { phase: 'RESOLUTION' })],
      nextCursor: null,
    });
    const { wrapper, rows } = await mountLog();

    expect(rows()).toEqual([
      [
        '2 Dec 2026 23:30:05',
        'zoe@test.local',
        'Trial',
        'example/model',
        'Success HTTP 200',
        '1,850 / 140',
        '0.00023994 € 0.00027900 $',
        '1,980 ms',
      ],
    ]);
    expect(wrapper.find('[data-test="simulated"]').exists()).toBe(false);
  });

  it('OPS-013: a failed call shows its kind, and a dash for what it does not have', async () => {
    vi.mocked(api.calls).mockResolvedValue({
      rows: [
        failure('TIMEOUT'),
        failure('UNAVAILABLE', { httpStatus: 503 }),
        failure('CREDIT_EXHAUSTED'),
        failure('UNUSABLE', { userEmail: null }),
      ],
      nextCursor: null,
    });
    const { wrapper, rows } = await mountLog();

    expect(rows().map((cells) => cells[4])).toEqual([
      'Timeout',
      'Unavailable HTTP 503',
      'Credit exhausted',
      'Unusable answer',
    ]);
    expect(rows()[0]!.slice(5, 7)).toEqual(['– / –', '–']);
    // DATA-006: the call of a deleted account stays, without its email.
    expect(rows()[3]![1]).toBe('Deleted account');
    // The enum values never appear on screen.
    expect(wrapper.get('tbody').text()).not.toMatch(
      /INVESTIGATION|CREDIT_EXHAUSTED|UNUSABLE/,
    );
  });

  it('AI-063: a simulated failure carries a badge', async () => {
    vi.mocked(api.calls).mockResolvedValue({
      rows: [failure('TIMEOUT', { simulated: true }), failure('UNAVAILABLE')],
      nextCursor: null,
    });
    const { wrapper } = await mountLog();

    const badges = wrapper
      .findAll('tbody tr')
      .map((line) => line.find('[data-test="simulated"]').exists());
    expect(badges).toEqual([true, false]);
  });

  it('OPS-013: Load more adds the next page under the first, until there is no more', async () => {
    vi.mocked(api.calls)
      .mockResolvedValueOnce({
        rows: [call('c4'), call('c3')],
        nextCursor: 'c3',
      })
      .mockResolvedValueOnce({ rows: [call('c2')], nextCursor: 'c2' })
      .mockResolvedValueOnce({ rows: [call('c1')], nextCursor: null });
    const { rows, more } = await mountLog();
    expect(api.calls).toHaveBeenLastCalledWith({ cursor: null });

    await more().trigger('click');
    await flushPromises();
    expect(api.calls).toHaveBeenLastCalledWith({ cursor: 'c3' });
    await more().trigger('click');
    await flushPromises();
    expect(api.calls).toHaveBeenLastCalledWith({ cursor: 'c2' });

    expect(rows().map((cells) => cells[1])).toEqual([
      'c4@test.local',
      'c3@test.local',
      'c2@test.local',
      'c1@test.local',
    ]);
    expect(more().exists()).toBe(false);
  });

  it('OPS-013: Load more is disabled while a page is loading', async () => {
    vi.mocked(api.calls)
      .mockResolvedValueOnce({ rows: [call('c2')], nextCursor: 'c2' })
      .mockReturnValueOnce(new Promise(() => {}));
    const { more } = await mountLog();
    expect(more().element.disabled).toBe(false);

    await more().trigger('click');
    expect(more().element.disabled).toBe(true);
  });

  it('API-051: a page that fails keeps the rows and can be asked again', async () => {
    vi.mocked(api.calls)
      .mockResolvedValueOnce({ rows: [call('c2')], nextCursor: 'c2' })
      .mockRejectedValueOnce(
        new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
      )
      .mockResolvedValueOnce({ rows: [call('c1')], nextCursor: null });
    const { wrapper, rows, more } = await mountLog();

    await more().trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Try again.',
    );
    expect(rows()).toHaveLength(1);

    await more().trigger('click');
    await flushPromises();
    expect(api.calls).toHaveBeenLastCalledWith({ cursor: 'c2' });
    expect(rows()).toHaveLength(2);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('API-051: a first page that fails can be asked again', async () => {
    vi.mocked(api.calls)
      .mockRejectedValueOnce(
        new ApiError(500, 'INTERNAL_ERROR', 'Developer text, never shown.'),
      )
      .mockResolvedValueOnce({ rows: [call('c1')], nextCursor: null });
    const { wrapper, rows, more } = await mountLog();
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Try again.',
    );
    expect(more().text()).toBe('Try again');

    await more().trigger('click');
    await flushPromises();
    expect(api.calls).toHaveBeenLastCalledWith({ cursor: null });
    expect(rows()).toHaveLength(1);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(more().exists()).toBe(false);
  });

  it('OPS-013: says so when nothing was ever called', async () => {
    vi.mocked(api.calls).mockResolvedValue({ rows: [], nextCursor: null });
    const { wrapper } = await mountLog();

    expect(wrapper.text()).toContain('No calls yet.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('API-002: an expired session goes back to the login page', async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    vi.mocked(api.calls).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Token expired.'),
    );
    await mountLog();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionExpired).toHaveBeenCalledOnce();
  });
});
