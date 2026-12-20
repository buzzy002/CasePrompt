import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { api } from '../api/index.js';
import { ApiError, request } from '../api/client.js';
import type { UserView } from '../api/types.js';
import { TOKEN_KEY, setSessionExpiredHandler, useAuthStore } from './auth.js';

vi.mock('../api/index.js', () => ({
  api: { register: vi.fn(), login: vi.fn(), me: vi.fn() },
}));

const user: UserView = {
  id: 'user-1',
  email: 'player@test.local',
  role: 'PLAYER',
  plan: 'FREE',
  simulatedFailure: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  setSessionExpiredHandler(null);
  vi.unstubAllGlobals();
});

describe('auth store', () => {
  it('API-002: login stores the token and loads the user', async () => {
    vi.mocked(api.login).mockResolvedValue({
      accessToken: 'token-1',
      expiresIn: 86400,
    });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();

    await auth.login('player@test.local', 'password123');

    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-1');
    expect(auth.isLoggedIn).toBe(true);
    expect(auth.user).toEqual(user);
  });

  it('API-020: a failed login stores nothing and rethrows the error', async () => {
    vi.mocked(api.login).mockRejectedValue(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong email or password.'),
    );
    const auth = useAuthStore();

    await expect(auth.login('player@test.local', 'nope')).rejects.toMatchObject(
      {
        code: 'INVALID_CREDENTIALS',
      },
    );

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(auth.isLoggedIn).toBe(false);
  });

  it('API-020: register creates the account, then logs in', async () => {
    vi.mocked(api.register).mockResolvedValue(user);
    vi.mocked(api.login).mockResolvedValue({
      accessToken: 'token-2',
      expiresIn: 86400,
    });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();

    await auth.register('player@test.local', 'password123');

    expect(api.register).toHaveBeenCalledWith(
      'player@test.local',
      'password123',
    );
    expect(api.login).toHaveBeenCalledWith('player@test.local', 'password123');
    expect(auth.isLoggedIn).toBe(true);
  });

  it('API-020: after the account is created, a failed login is retried without signing up again', async () => {
    vi.mocked(api.register).mockResolvedValue(user);
    vi.mocked(api.login)
      .mockRejectedValueOnce(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many'))
      .mockResolvedValueOnce({ accessToken: 'token-3', expiresIn: 86400 });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();

    await expect(
      auth.register('player@test.local', 'password123'),
    ).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
    });
    expect(auth.isLoggedIn).toBe(false);

    // Same account, typed with a space and capitals: the API trims and lowercases it.
    await auth.register(' Player@Test.local', 'password123');

    expect(api.register).toHaveBeenCalledTimes(1);
    expect(api.login).toHaveBeenCalledTimes(2);
    expect(auth.isLoggedIn).toBe(true);
  });

  it('API-020: a sign-up with another email after a failed login creates that account', async () => {
    vi.mocked(api.register).mockResolvedValue(user);
    vi.mocked(api.login)
      .mockRejectedValueOnce(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many'))
      .mockResolvedValueOnce({ accessToken: 'token-4', expiresIn: 86400 });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();

    await expect(
      auth.register('first@test.local', 'password123'),
    ).rejects.toBeInstanceOf(ApiError);
    await auth.register('second@test.local', 'password123');

    expect(api.register).toHaveBeenCalledTimes(2);
    expect(api.register).toHaveBeenLastCalledWith(
      'second@test.local',
      'password123',
    );
  });

  it('SEC-006: UNAUTHENTICATED clears the token and sends the player to the login page', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired');
    setActivePinia(createPinia());
    const handler = vi.fn();
    setSessionExpiredHandler(handler);
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Expired.'),
    );
    const auth = useAuthStore();

    await expect(auth.fetchMe()).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(auth.isLoggedIn).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('SEC-006: UNAUTHENTICATED clears the token without redirect when asked', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired');
    setActivePinia(createPinia());
    const handler = vi.fn();
    setSessionExpiredHandler(handler);
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Expired.'),
    );
    const auth = useAuthStore();

    await expect(auth.fetchMe(false)).rejects.toBeInstanceOf(ApiError);

    expect(auth.isLoggedIn).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it('SEC-006: another error keeps the session', async () => {
    localStorage.setItem(TOKEN_KEY, 'valid');
    setActivePinia(createPinia());
    vi.mocked(api.me).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Boom.'),
    );
    const auth = useAuthStore();

    await expect(auth.fetchMe()).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });

    expect(auth.isLoggedIn).toBe(true);
  });

  it('SEC-006: logout clears the token and the user', async () => {
    vi.mocked(api.login).mockResolvedValue({
      accessToken: 'token-1',
      expiresIn: 86400,
    });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();
    await auth.login('player@test.local', 'password123');

    auth.logout();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(auth.isLoggedIn).toBe(false);
    expect(auth.user).toBeNull();
  });

  it('API-002: a token saved by an earlier visit is picked up at startup', () => {
    localStorage.setItem(TOKEN_KEY, 'saved');
    setActivePinia(createPinia());

    expect(useAuthStore().isLoggedIn).toBe(true);
  });

  it('API-002: the API client sends the stored token', async () => {
    vi.mocked(api.login).mockResolvedValue({
      accessToken: 'token-1',
      expiresIn: 86400,
    });
    vi.mocked(api.me).mockResolvedValue(user);
    const auth = useAuthStore();
    await auth.login('player@test.local', 'password123');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await request('GET', '/auth/me');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer token-1',
    );
  });
});
