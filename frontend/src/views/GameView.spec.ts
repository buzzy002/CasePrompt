import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { GameView as Game } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../stores/auth.js';
import GameView from './GameView.vue';

vi.mock('../api/index.js', () => ({
  api: {
    getGame: vi.fn(),
    startGame: vi.fn(),
    imageUrl: (name: string) => `/api/images/${name}`,
  },
}));

function gameWith(fields: Partial<Game> = {}): Game {
  return {
    id: 'game-1',
    case: {
      id: 'locked-study',
      title: 'The Locked Study',
      side: 'DEFENCE',
      actionLimit: 15,
      intro: 'A collector was found dead.',
      sceneImage: 'study.png',
      resolutionCharacter: 'Judge Moreau',
      resolutionImage: 'court.png',
    },
    phase: 'INVESTIGATION',
    actionsLeft: 15,
    resolutionTurnsLeft: 5,
    playerTextMax: 500,
    blocked: false,
    evidenceFile: [],
    history: [],
    ending: null,
    startedAt: '2026-12-01T18:00:00Z',
    finishedAt: null,
    ...fields,
  };
}

async function mountPage() {
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/games/game-1');
  await router.isReady();
  const wrapper = mount(GameView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  setSessionExpiredHandler(null);
});

describe('GameView (F6)', () => {
  it.each([
    [{ actionsLeft: 15 }, 'Investigation', '15 actions left', false],
    [{ actionsLeft: 4 }, 'Investigation', '4 actions left', false],
    [{ actionsLeft: 3 }, 'Investigation', '3 actions left', true],
    [
      { phase: 'RESOLUTION', actionsLeft: 0, resolutionTurnsLeft: 1 },
      'Trial',
      '1 reply left',
      true,
    ],
  ] as const)(
    'ENG-081: %o shows the phase and what is left, in large red text at 3 or fewer',
    async (fields, phase, text, low) => {
      vi.mocked(api.getGame).mockResolvedValue(gameWith(fields));
      const { wrapper } = await mountPage();

      const counter = wrapper.get('[data-test="counter"]');
      expect(counter.text()).toBe(text);
      expect(counter.element.parentElement!.textContent).toContain(phase);
      // stamp-light is readable on the desk only in bold and text-xl (DESIGN.md).
      for (const name of ['text-stamp-light', 'font-bold', 'text-xl']) {
        expect(counter.classes().includes(name)).toBe(low);
      }
      expect(wrapper.text()).not.toMatch(/INVESTIGATION|RESOLUTION/);
    },
  );

  it('ENG-090: the evidence file keeps the order received and marks only the evidence', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        evidenceFile: [
          { code: 'tie', name: 'Red tie', evidence: true },
          { code: 'key', name: 'Brass key', evidence: false },
        ],
      }),
    );
    const { wrapper } = await mountPage();

    // The mark is a symbol, with the word for screen readers.
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
      '■Red tieEvidence',
      'Brass key',
    ]);
  });

  it('ENG-043, API-051: a blocked game says so, and starts a new game of the same case', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith({ blocked: true }));
    vi.mocked(api.startGame).mockResolvedValue({ id: 'game-2' } as Game);
    const { wrapper, router } = await mountPage();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toContain(
      'The game master cannot continue this game. Start a new one.',
    );
    await alert.get('button').trigger('click');
    await flushPromises();

    expect(api.startGame).toHaveBeenCalledExactlyOnceWith('locked-study');
    expect(router.currentRoute.value.fullPath).toBe('/games/game-2');
    // The page loads the new game: the same component is reused.
    expect(api.getGame).toHaveBeenLastCalledWith('game-2');
  });

  it('ENG-081, API-052: a finished game shows its outcome and its text, never an enum value or markup', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        phase: 'FINISHED',
        ending: { code: 'convicted', outcome: 'LOSS', text: 'The <b>end</b>.' },
        finishedAt: '2026-12-02T18:00:00Z',
      }),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.text()).toContain('Lost');
    expect(wrapper.text()).toContain('The <b>end</b>.');
    expect(wrapper.find('b').exists()).toBe(false);
    expect(wrapper.find('[data-test="counter"]').exists()).toBe(false);
    expect(wrapper.text()).not.toMatch(/FINISHED|LOSS/);
  });

  it('ENG-063: the scene is its image, title and intro, unfolded until the first turn', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith());
    const { wrapper } = await mountPage();

    expect(wrapper.get('img').attributes('src')).toBe('/api/images/study.png');
    expect(wrapper.get('h1').text()).toBe('The Locked Study');
    const intro = wrapper.get('details');
    expect(intro.text()).toContain('A collector was found dead.');
    expect(intro.element.open).toBe(true);
  });

  it('DESIGN.md 7: folds the intro once a turn is played, and puts the ending above the history', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        phase: 'FINISHED',
        ending: { code: 'convicted', outcome: 'LOSS', text: 'The end.' },
        history: [
          {
            number: 1,
            phase: 'INVESTIGATION',
            playerText: 'look around',
            narration: 'Dust everywhere.',
            aiGenerated: true,
            result: null,
          },
        ],
      }),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.get('details').element.open).toBe(false);
    expect(wrapper.findAll('h2').map((title) => title.text())).toEqual([
      'Evidence file',
      'Lost',
      'History',
    ]);
  });

  it('API-051: a game that cannot be loaded shows the fixed text of its code', async () => {
    vi.mocked(api.getGame).mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toContain('This page does not exist.');
    expect(alert.text()).not.toContain('Developer text');
    expect(alert.get('a').attributes('href')).toBe('/games');
  });
});
