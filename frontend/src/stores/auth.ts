import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api } from '../api';
import { ApiError, setTokenGetter } from '../api/client';
import type { UserView } from '../api/types';

export const TOKEN_KEY = 'caseprompt.token';

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token === null) {
      localStorage.removeItem(TOKEN_KEY);
    } else {
      localStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // Storage unavailable: the session then lasts until the page is reloaded.
  }
}

// Called when the session is over (token expired or refused). The router registers it, so the
// store does not import the router (which imports the store for its guard).
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(readToken());
  const user = ref<UserView | null>(null);

  const isLoggedIn = computed(() => token.value !== null);
  const isAdmin = computed(() => user.value?.role === 'ADMINISTRATOR');

  // The client reads the token on every request (src/api/client.ts).
  setTokenGetter(() => token.value);

  function clearSession(): void {
    token.value = null;
    user.value = null;
    writeToken(null);
  }

  // UNAUTHENTICATED (expired token, deleted user): clear the session and go to /login.
  // Any other error is left to the caller. Other steps can call this from their own catch.
  function handleApiError(error: unknown, redirectToLogin = true): void {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
      clearSession();
      if (redirectToLogin) {
        sessionExpiredHandler?.();
      }
    }
  }

  async function login(email: string, password: string): Promise<void> {
    const result = await api.login(email, password);
    token.value = result.accessToken;
    writeToken(result.accessToken);
    try {
      user.value = await api.me();
    } catch (error) {
      // No half-open session: a token without a user would confuse the guard.
      clearSession();
      throw error;
    }
  }

  async function register(email: string, password: string): Promise<void> {
    await api.register(email, password);
    await login(email, password);
  }

  function logout(): void {
    clearSession();
  }

  // Reloads the signed-in user. Without a token there is nothing to load.
  async function fetchMe(redirectToLogin = true): Promise<void> {
    if (token.value === null) {
      user.value = null;
      return;
    }
    try {
      user.value = await api.me();
    } catch (error) {
      handleApiError(error, redirectToLogin);
      throw error;
    }
  }

  return { user, isLoggedIn, isAdmin, login, register, logout, fetchMe, handleApiError };
});