import { describe, it, expect } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import { createAppRouter } from './index.js';
import GameView from '../views/GameView.vue';

describe('router', () => {
  it('resolves /games/123 to GameView', () => {
    const router = createAppRouter(createMemoryHistory());
    const resolved = router.resolve('/games/123');

    expect(resolved.matched[0]?.components?.default).toBe(GameView);
    expect(resolved.params.gameId).toBe('123');
  });
});
