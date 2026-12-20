import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { api } from '../api/index.js';
import { ApiError } from '../api/client.js';
import type { UserView } from '../api/types.js';
import { TOKEN_KEY } from '../stores/auth.js';
import { createAppRouter } from './index.js';

vi.mock('../api/index.js', () => ({
  api: { register: vi.fn(), login: vi.fn(), me: vi.fn() },
}));

const player: UserView = {
  id: 'user-1',
  email: 'player@test.local',
  role: 'PLAYER',
  plan: 'FREE',
  simulatedFailure: null,
};

const admin: UserView = { ...player, id: 'user-2', role: 'ADMINISTRATOR' };

// The store reads the token when it is created, so the token is saved first, then a fresh
// Pinia and a fresh router are built.
function setup(token?: string) {
  localStorage.clear();
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  }
  setActivePinia(createPinia());
  return createAppRouter(createMemoryHistory());
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('router guard (F4)', () => {
  it('API-002: a protected route without a token goes to /login and remembers the page', async () => {
    const router = setup();

    await router.push('/games/123');

    const current = router.currentRoute.value;
    expect(current.name).toBe('login');
    expect(current.query.redirect).toBe('/games/123');
  });

  it('API-002: a protected route with a token is allowed', async () => {
    const router = setup('token-1');

    await router.push('/cases');

    expect(router.currentRoute.value.name).toBe('cases');
    expect(api.me).not.toHaveBeenCalled();
  });

  it('API-002: a public route is allowed without a token', async () => {
    const router = setup();

    await router.push('/plans');

    expect(router.currentRoute.value.name).toBe('plans');
  });

  it('OPS-023: the admin route without a token goes to /login', async () => {
    const router = setup();

    await router.push('/admin');

    const current = router.currentRoute.value;
    expect(current.name).toBe('login');
    expect(current.query.redirect).toBe('/admin');
    expect(api.me).not.toHaveBeenCalled();
  });

  it('OPS-023: after a reload, the admin route waits for the user and lets an administrator in', async () => {
    vi.mocked(api.me).mockResolvedValue(admin);
    const router = setup('token-1');

    await router.push('/admin');

    expect(api.me).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.name).toBe('admin');
  });

  it('OPS-023: the admin route sends a simple player to /cases', async () => {
    vi.mocked(api.me).mockResolvedValue(player);
    const router = setup('token-1');

    await router.push('/admin');

    expect(router.currentRoute.value.name).toBe('cases');
  });

  it('SEC-006: an expired token on the admin route clears the session and goes to /login', async () => {
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Expired.'),
    );
    const router = setup('expired');

    await router.push('/admin');

    const current = router.currentRoute.value;
    expect(current.name).toBe('login');
    expect(current.query.redirect).toBe('/admin');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('OPS-023: another error on the admin route keeps the session and sends the player to /cases', async () => {
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Boom.'),
    );
    const router = setup('token-1');

    await router.push('/admin');

    expect(router.currentRoute.value.name).toBe('cases');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-1');
  });
});
