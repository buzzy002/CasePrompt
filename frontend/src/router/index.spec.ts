import { describe, it, expect } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import { createAppRouter } from './index';
import GameView from '../views/GameView.vue';

describe('router', () => {
  it('resolves /games/123 to GameView', async () => {
    const router = createAppRouter(createMemoryHistory());
    await router.push('/games/123');

    const current = router.currentRoute.value;
    expect(current.matched[0]?.components?.default).toBe(GameView);
    expect(current.params.gameId).toBe('123');
  });
}); 