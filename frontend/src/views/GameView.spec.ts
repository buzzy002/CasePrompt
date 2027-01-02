import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { GameView as Game, TurnResult, TurnView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../stores/auth.js';
import GameView from './GameView.vue';

vi.mock('../api/index.js', () => ({
  api: {
    getGame: vi.fn(),
    startGame: vi.fn(),
    investigationTurn: vi.fn(),
    resolutionTurn: vi.fn(),
    goToTrial: vi.fn(),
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

function turnWith(fields: Partial<TurnView> = {}): TurnView {
  return {
    number: 1,
    phase: 'INVESTIGATION',
    playerText: 'look around',
    narration: 'Dust everywhere.',
    aiGenerated: true,
    result: null,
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

type Page = Awaited<ReturnType<typeof mountPage>>['wrapper'];

async function play(wrapper: Page, text: string): Promise<void> {
  await wrapper.get('textarea').setValue(text);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
}

async function click(wrapper: Page, label: string): Promise<void> {
  const button = wrapper
    .findAll('button')
    .find((candidate) => candidate.text() === label);
  if (!button) throw new Error(`No button "${label}"`);
  await button.trigger('click');
  await flushPromises();
}

beforeEach(() => {
  vi.resetAllMocks();
  // jsdom has no layout, so no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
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

  it('DESIGN.md 7: folds the intro once a turn is played', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({ history: [turnWith()] }),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.get('details').element.open).toBe(false);
  });

  it('DESIGN.md 7: puts the ending above the history, under the courtroom', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        phase: 'FINISHED',
        ending: { code: 'convicted', outcome: 'LOSS', text: 'The end.' },
        history: [turnWith()],
      }),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.get('img').attributes('src')).toBe('/api/images/court.png');
    expect(wrapper.get('h1').text()).toBe('Judge Moreau');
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

function resultWith(fields: Partial<TurnResult> = {}): TurnResult {
  return {
    turn: turnWith({
      playerText: 'search the drawer',
      narration: 'The drawer creaks open.',
      result: 'A brass key.',
    }),
    itemsGained: [],
    game: { phase: 'INVESTIGATION', actionsLeft: 14, resolutionTurnsLeft: 5 },
    ending: null,
    ...fields,
  };
}

const NOTICE = 'The investigation is over. Time for the trial.';

describe('GameView: an investigation turn (F7)', () => {
  it('ENG-060, ENG-090, API-053: a turn joins the history, its items the evidence file, and the counter moves', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        evidenceFile: [{ code: 'tie', name: 'Red tie', evidence: true }],
      }),
    );
    vi.mocked(api.investigationTurn).mockResolvedValue(
      resultWith({
        // In the order of the action, not of the evidence file.
        itemsGained: [
          { code: 'letter', name: 'Torn letter', evidence: false },
          { code: 'key', name: 'Brass key', evidence: false },
        ],
      }),
    );
    const { wrapper } = await mountPage();
    vi.useFakeTimers();
    await wrapper.get('textarea').setValue('search the drawer');
    await wrapper.get('form').trigger('submit');
    await vi.advanceTimersByTimeAsync(0);

    expect(api.investigationTurn).toHaveBeenCalledExactlyOnceWith(
      'game-1',
      'search the drawer',
    );
    expect(wrapper.get('ol').text()).toContain('The drawer creaks open.');
    expect(wrapper.get('ol').text()).toContain('AI-generated');
    expect(wrapper.get('[data-test="counter"]').text()).toBe('14 actions left');
    expect(wrapper.text()).not.toContain(NOTICE);
    const items = () => wrapper.findAll('ul li').map((item) => item.text());
    expect(items()).toEqual([
      '■Red tieEvidence',
      'Brass key New',
      'Torn letter New',
    ]);

    // The highlight is short; the item stays.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(items()).toEqual(['■Red tieEvidence', 'Brass key', 'Torn letter']);
  });

  it('ENG-054: the last action announces the trial', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith({ actionsLeft: 1 }));
    vi.mocked(api.investigationTurn).mockResolvedValue(
      resultWith({
        game: { phase: 'RESOLUTION', actionsLeft: 0, resolutionTurnsLeft: 5 },
      }),
    );
    const { wrapper } = await mountPage();
    await play(wrapper, 'look');

    expect(wrapper.get('[data-test="trial-notice"]').text()).toBe(NOTICE);
    expect(wrapper.get('[data-test="counter"]').text()).toBe('5 replies left');
    expect(wrapper.get('label').text()).toBe('Make your case.');
  });

  it('API-050, ENG-014: WRONG_PHASE reloads the game and keeps the text and the message', async () => {
    vi.mocked(api.getGame)
      .mockResolvedValueOnce(gameWith())
      .mockResolvedValueOnce(gameWith({ phase: 'RESOLUTION' }));
    vi.mocked(api.investigationTurn).mockRejectedValue(
      new ApiError(409, 'WRONG_PHASE', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();
    await play(wrapper, 'look under the desk');

    expect(api.getGame).toHaveBeenCalledTimes(2);
    expect(wrapper.get('[data-test="counter"]').text()).toBe('5 replies left');
    expect(wrapper.get('textarea').element.value).toBe('look under the desk');
    expect(wrapper.get('form [role="alert"]').text()).toBe(
      'This game has moved on. Reload the page.',
    );
    expect(wrapper.text()).toContain(NOTICE);
    expect(wrapper.text()).not.toContain('Developer text');
  });

  it('API-050: another error does not reload the game', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith());
    vi.mocked(api.investigationTurn).mockRejectedValue(
      new ApiError(504, 'AI_TIMEOUT', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();
    await play(wrapper, 'look');

    expect(api.getGame).toHaveBeenCalledOnce();
    expect(wrapper.get('textarea').element.value).toBe('look');
    expect(wrapper.get('[data-test="counter"]').text()).toBe('15 actions left');
  });

  it.each([{ blocked: true }, { phase: 'FINISHED' }] as const)(
    'ENG-013, ENG-043: no input when the game is %o',
    async (fields) => {
      vi.mocked(api.getGame).mockResolvedValue(gameWith(fields));
      const { wrapper } = await mountPage();
      expect(wrapper.find('textarea').exists()).toBe(false);
    },
  );
});

function finishedGame(): Game {
  return gameWith({
    phase: 'FINISHED',
    ending: { code: 'convicted', outcome: 'LOSS', text: 'The end.' },
  });
}

describe('GameView: the trial (F8)', () => {
  it('API-054, ENG-015: goes to trial only after a confirmation', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith());
    vi.mocked(api.goToTrial).mockResolvedValue(
      gameWith({ phase: 'RESOLUTION' }),
    );
    const { wrapper } = await mountPage();

    await click(wrapper, 'Go to trial');
    expect(api.goToTrial).not.toHaveBeenCalled();
    await click(wrapper, 'Keep investigating');
    expect(api.goToTrial).not.toHaveBeenCalled();

    await click(wrapper, 'Go to trial');
    await click(wrapper, 'Go to trial');
    expect(api.goToTrial).toHaveBeenCalledExactlyOnceWith('game-1');
    expect(wrapper.get('h1').text()).toBe('Judge Moreau');
    expect(wrapper.text()).toContain(NOTICE);
    expect(wrapper.text()).not.toContain('Keep investigating');
  });

  it('ENG-072, ENG-077: announces the last reply, then shows the ending', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({ phase: 'RESOLUTION', resolutionTurnsLeft: 1 }),
    );
    vi.mocked(api.resolutionTurn).mockResolvedValue(
      resultWith({
        turn: turnWith({ phase: 'RESOLUTION' }),
        game: { phase: 'FINISHED', actionsLeft: 0, resolutionTurnsLeft: 0 },
        ending: { code: 'acquitted', outcome: 'WIN', text: 'You are free.' },
      }),
    );
    const { wrapper } = await mountPage();
    expect(wrapper.get('[data-test="last-reply"]').text()).toBe(
      'Last reply: the judge will decide.',
    );

    await play(wrapper, 'The letter proves it.');
    expect(api.resolutionTurn).toHaveBeenCalledExactlyOnceWith(
      'game-1',
      'The letter proves it.',
    );
    expect(wrapper.text()).toContain('Won');
    expect(wrapper.text()).toContain('You are free.');
    expect(wrapper.text()).toContain('Play again');
    expect(wrapper.find('textarea').exists()).toBe(false);
    expect(wrapper.find('[data-test="last-reply"]').exists()).toBe(false);
  });

  it('ENG-091: one "Trial" heading, above the first turn of the resolution', async () => {
    vi.mocked(api.getGame).mockResolvedValue(
      gameWith({
        phase: 'RESOLUTION',
        history: [
          turnWith(),
          turnWith({ number: 2, phase: 'RESOLUTION' }),
          turnWith({ number: 3, phase: 'RESOLUTION' }),
        ],
      }),
    );
    const { wrapper } = await mountPage();

    const turns = wrapper.get('ol').findAll('li');
    expect(turns.map((turn) => turn.find('h3').exists())).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('API-050, API-051: a refused trial says why and keeps the investigation', async () => {
    vi.mocked(api.getGame).mockResolvedValue(gameWith());
    vi.mocked(api.goToTrial).mockRejectedValue(
      new ApiError(409, 'TURN_IN_PROGRESS', 'Developer text, never shown.'),
    );
    const { wrapper } = await mountPage();
    await wrapper.get('textarea').setValue('open the safe');

    await click(wrapper, 'Go to trial');
    await click(wrapper, 'Go to trial');

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Your previous action is still being played.',
    );
    expect(wrapper.text()).not.toContain('Developer text');
    expect(wrapper.get('textarea').element.value).toBe('open the safe');
    expect(wrapper.get('h1').text()).toBe('The Locked Study');
    expect(api.getGame).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['WRONG_PHASE', { phase: 'RESOLUTION' }, NOTICE],
    [
      'GAME_FINISHED',
      {
        phase: 'FINISHED',
        ending: { code: 'convicted', outcome: 'LOSS', text: 'The end.' },
      },
      'The end.',
    ],
    [
      'GAME_BLOCKED',
      { blocked: true },
      'The game master cannot continue this game. Start a new one.',
    ],
  ] as const)(
    'ENG-015: refused with %s, the trial shows the game as it is now',
    async (code, fields, text) => {
      vi.mocked(api.getGame)
        .mockResolvedValueOnce(gameWith())
        .mockResolvedValueOnce(gameWith(fields));
      vi.mocked(api.goToTrial).mockRejectedValue(
        new ApiError(409, code, 'Developer text, never shown.'),
      );
      const { wrapper } = await mountPage();

      await click(wrapper, 'Go to trial');
      await click(wrapper, 'Go to trial');

      expect(wrapper.text()).toContain(text);
      expect(wrapper.text()).not.toContain('Go to trial');
    },
  );

  it.each([
    { phase: 'RESOLUTION' },
    { phase: 'FINISHED' },
    { blocked: true },
  ] as const)(
    'ENG-015: no "Go to trial" when the game is %o',
    async (fields) => {
      vi.mocked(api.getGame).mockResolvedValue(gameWith(fields));
      const { wrapper } = await mountPage();
      expect(wrapper.text()).not.toContain('Go to trial');
    },
  );

  it('ENG-082: "Play again" starts a new game of the same case and opens it', async () => {
    vi.mocked(api.getGame).mockResolvedValue(finishedGame());
    vi.mocked(api.startGame).mockResolvedValue(gameWith({ id: 'game-2' }));
    const { wrapper, router } = await mountPage();

    await click(wrapper, 'Play again');

    expect(vi.mocked(api.startGame).mock.calls[0]![0]).toBe('locked-study');
    expect(router.currentRoute.value.params.gameId).toBe('game-2');
  });

  it('"My games" goes to the list of games', async () => {
    vi.mocked(api.getGame).mockResolvedValue(finishedGame());
    const { wrapper, router } = await mountPage();

    await click(wrapper, 'My games');

    expect(router.currentRoute.value.name).toBe('games');
  });
});

describe('GameView: the keyboard of a phone (N5)', () => {
  // jsdom has no visual viewport: its "resize" is what an opening keyboard causes.
  let viewport: EventTarget;
  const scroll = () => vi.mocked(Element.prototype.scrollIntoView);

  beforeEach(() => {
    viewport = new EventTarget();
    vi.stubGlobal('visualViewport', viewport);
    vi.mocked(api.getGame).mockResolvedValue(gameWith());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('N5: once it is open, the page goes to the end of the game, a single time', async () => {
    const { wrapper } = await mountPage();
    await wrapper.get('textarea').trigger('focusin');
    expect(scroll()).not.toHaveBeenCalled();

    viewport.dispatchEvent(new Event('resize'));
    expect(scroll()).toHaveBeenCalledExactlyOnceWith({ block: 'end' });
    viewport.dispatchEvent(new Event('resize'));
    expect(scroll()).toHaveBeenCalledOnce();
  });

  it('N5: the page does not move without the field, after it, or after the page is left', async () => {
    const { wrapper } = await mountPage();
    await wrapper.get('form button').trigger('focusin');
    viewport.dispatchEvent(new Event('resize'));

    await wrapper.get('textarea').trigger('focusin');
    await wrapper.get('textarea').trigger('focusout');
    viewport.dispatchEvent(new Event('resize'));

    await wrapper.get('textarea').trigger('focusin');
    wrapper.unmount();
    viewport.dispatchEvent(new Event('resize'));
    expect(scroll()).not.toHaveBeenCalled();
  });
});
