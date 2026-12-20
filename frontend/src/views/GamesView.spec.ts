import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { GameSummary, GameView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../stores/auth.js';
import GamesView from './GamesView.vue';

vi.mock('../api/index.js', () => ({
  api: { listGames: vi.fn(), startGame: vi.fn() },
}));

function summary(id: string, fields: Partial<GameSummary>): GameSummary {
  return {
    id,
    caseId: 'locked-study',
    caseTitle: 'The Locked Study',
    phase: 'INVESTIGATION',
    outcome: null,
    startedAt: '2026-12-01T18:00:00Z',
    finishedAt: null,
    ...fields,
  };
}

const finished = {
  phase: 'FINISHED',
  finishedAt: '2026-12-02T18:00:00Z',
} as const;

// Newest first, as the API sends them (API-032).
const games: GameSummary[] = [
  summary('game-4', { phase: 'RESOLUTION' }),
  summary('game-3', { ...finished, outcome: 'LOSS' }),
  summary('game-2', { ...finished, outcome: 'WIN' }),
  summary('game-1', { caseId: 'harbour', caseTitle: 'The Harbour' }),
];

const startedGame = { id: 'game-5' } as GameView;

async function mountPage() {
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/games');
  await router.isReady();
  const wrapper = mount(GamesView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  setSessionExpiredHandler(null);
});

describe('GamesView (F5)', () => {
  it('API-032: the games are shown in the order received, with their phase or outcome', async () => {
    vi.mocked(api.listGames).mockResolvedValue(games);
    const { wrapper } = await mountPage();

    const rows = wrapper.findAll('li').map((row) => row.text());
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain('Trial · Started 1 Dec 2026');
    expect(rows[1]).toContain('Lost');
    expect(rows[2]).toContain('Won');
    expect(rows[3]).toContain('The Harbour');
    expect(rows[3]).toContain('Investigation');
    // The enum values never appear on screen.
    expect(wrapper.text()).not.toMatch(/RESOLUTION|LOSS|WIN|INVESTIGATION/);
  });

  it('ENG-081: an unfinished game has a Resume link to its page', async () => {
    vi.mocked(api.listGames).mockResolvedValue(games);
    const { wrapper } = await mountPage();

    const resume = wrapper
      .findAll('a')
      .filter((link) => link.text() === 'Resume');
    expect(resume.map((link) => link.attributes('href'))).toEqual([
      '/games/game-4',
      '/games/game-1',
    ]);
  });

  it('ENG-082: Play again starts the same case and opens the new game', async () => {
    vi.mocked(api.listGames).mockResolvedValue(games);
    vi.mocked(api.startGame).mockResolvedValue(startedGame);
    const { wrapper, router } = await mountPage();

    const buttons = wrapper.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual([
      'Play again',
      'Play again',
    ]);
    await buttons[1]!.trigger('click');
    await flushPromises();

    expect(api.startGame).toHaveBeenCalledExactlyOnceWith('locked-study');
    expect(router.currentRoute.value.fullPath).toBe('/games/game-5');
  });

  it('ENG-082: only the clicked row says Starting…, even with two games of the same case', async () => {
    vi.mocked(api.listGames).mockResolvedValue(games);
    vi.mocked(api.startGame).mockReturnValue(new Promise(() => {}));
    const { wrapper } = await mountPage();

    await wrapper.findAll('button')[0]!.trigger('click');
    await flushPromises();

    const buttons = wrapper.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual([
      'Starting…',
      'Play again',
    ]);
    expect(buttons.every((button) => button.element.disabled)).toBe(true);
  });

  it('ENG-083: QUOTA_EXHAUSTED on Play again shows its fixed text and a link to the plans', async () => {
    vi.mocked(api.listGames).mockResolvedValue(games);
    vi.mocked(api.startGame).mockRejectedValue(
      new ApiError(429, 'QUOTA_EXHAUSTED', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();

    await wrapper.find('button').trigger('click');
    await flushPromises();

    const alert = wrapper.find('[role="alert"]');
    expect(alert.text()).toContain(
      'You have used all your games for this month.',
    );
    expect(alert.text()).not.toContain('Developer text');
    expect(alert.find('a').attributes('href')).toBe('/plans');
  });

  it('API-002: an expired session clears the token and goes back to the login page', async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    vi.mocked(api.listGames).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Token expired.'),
    );
    await mountPage();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionExpired).toHaveBeenCalledTimes(1);
  });

  it('ENG-080: without any game, the page points to the cases', async () => {
    vi.mocked(api.listGames).mockResolvedValue([]);
    const { wrapper } = await mountPage();

    expect(wrapper.text()).toContain('You have not played yet.');
    expect(wrapper.find('a').attributes('href')).toBe('/cases');
  });
});
