import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { CaseView, GameView } from '../api/types.js';
import { createAppRouter } from '../router/index.js';
import { TOKEN_KEY, setSessionExpiredHandler } from '../stores/auth.js';
import CasesView from './CasesView.vue';

vi.mock('../api/index.js', () => ({
  api: {
    listCases: vi.fn(),
    startGame: vi.fn(),
    imageUrl: (fileName: string) => '/api/images/' + fileName,
  },
}));

const study: CaseView = {
  id: 'locked-study',
  title: 'The Locked Study',
  side: 'DEFENCE',
  actionLimit: 15,
  intro: 'A collector was found dead in his study.',
  sceneImage: 'study.png',
  resolutionCharacter: 'The judge',
  resolutionImage: 'court.png',
};

const harbour: CaseView = {
  ...study,
  id: 'harbour',
  title: 'The Harbour',
  side: 'PROSECUTION',
};

// The only GameView field the page reads after a start is the id.
const startedGame = { id: 'game-1' } as GameView;

// A signed-in player on /cases, with the real router and its guard.
async function mountPage() {
  localStorage.clear();
  localStorage.setItem(TOKEN_KEY, 'token-1');
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push('/cases');
  await router.isReady();
  const wrapper = mount(CasesView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  setSessionExpiredHandler(null);
});

describe('CasesView (F5)', () => {
  it('ENG-063: a case shows its image, title, side, turn count and intro only', async () => {
    vi.mocked(api.listCases).mockResolvedValue([study]);
    const { wrapper } = await mountPage();

    expect(wrapper.find('h2').text()).toBe('The Locked Study');
    expect(wrapper.text()).toContain('Defence · 15 turns');
    expect(wrapper.text()).toContain(study.intro);
    expect(wrapper.find('img').attributes('src')).toBe('/api/images/study.png');
    expect(wrapper.find('img').attributes('alt')).toBe('');
    // The enum value never appears on screen.
    expect(wrapper.text()).not.toContain('DEFENCE');
  });

  it('ENG-080: Start creates a game and opens it', async () => {
    vi.mocked(api.listCases).mockResolvedValue([study, harbour]);
    vi.mocked(api.startGame).mockResolvedValue(startedGame);
    const { wrapper, router } = await mountPage();

    await wrapper.findAll('button')[1]!.trigger('click');
    await flushPromises();

    expect(api.startGame).toHaveBeenCalledExactlyOnceWith('harbour');
    expect(router.currentRoute.value.fullPath).toBe('/games/game-1');
  });

  it('ENG-080: a second click while a game is being created starts nothing', async () => {
    vi.mocked(api.listCases).mockResolvedValue([study, harbour]);
    let finish: (game: GameView) => void = () => {};
    vi.mocked(api.startGame).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { wrapper } = await mountPage();

    await wrapper.findAll('button')[0]!.trigger('click');
    await flushPromises();
    const buttons = wrapper.findAll('button');
    expect(buttons[0]!.text()).toBe('Starting…');
    expect(buttons[1]!.text()).toBe('Start');
    expect(buttons.every((button) => button.element.disabled)).toBe(true);
    await buttons[1]!.trigger('click');

    finish(startedGame);
    await flushPromises();
    expect(api.startGame).toHaveBeenCalledTimes(1);
  });

  it('ENG-083: QUOTA_EXHAUSTED shows its fixed text and a link to the plans (API-051)', async () => {
    vi.mocked(api.listCases).mockResolvedValue([study]);
    vi.mocked(api.startGame).mockRejectedValue(
      new ApiError(429, 'QUOTA_EXHAUSTED', 'Developer text, never shown.'),
    );
    const { wrapper, router } = await mountPage();

    await wrapper.find('button').trigger('click');
    await flushPromises();

    const alert = wrapper.find('[role="alert"]');
    expect(alert.text()).toContain(
      'You have used all your games for this month.',
    );
    expect(alert.text()).not.toContain('Developer text');
    expect(alert.find('a').attributes('href')).toBe('/plans');
    expect(router.currentRoute.value.fullPath).toBe('/cases');
  });

  it('API-051: an error that is not an ApiError shows the INTERNAL_ERROR text', async () => {
    vi.mocked(api.listCases).mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    const { wrapper } = await mountPage();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Something went wrong. Try again.',
    );
  });

  it('API-002: an expired session clears the token and goes back to the login page', async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);
    vi.mocked(api.listCases).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Token expired.'),
    );
    await mountPage();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionExpired).toHaveBeenCalledTimes(1);
  });

  it('ENG-052: a limit of one turn is written in the singular', async () => {
    vi.mocked(api.listCases).mockResolvedValue([{ ...study, actionLimit: 1 }]);
    const { wrapper } = await mountPage();

    expect(wrapper.text()).toContain('Defence · 1 turn');
    expect(wrapper.text()).not.toContain('1 turns');
  });

  it('CASE-037: no active case gives an empty-list message', async () => {
    vi.mocked(api.listCases).mockResolvedValue([]);
    const { wrapper } = await mountPage();

    expect(wrapper.text()).toContain('There is no case to play yet.');
  });
});
