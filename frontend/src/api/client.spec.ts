import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, setTokenGetter } from './client.js';
import { messageFor } from './errorMessages.js';
import type { ErrorCode, UserView } from './types.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch(outcome: Response | Error) {
  const fn = vi.fn<typeof fetch>();
  if (outcome instanceof Error) {
    fn.mockRejectedValue(outcome);
  } else {
    fn.mockResolvedValue(outcome);
  }
  vi.stubGlobal('fetch', fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>): {
  url: string;
  init: RequestInit;
} {
  const call = fn.mock.calls.at(-1);
  if (!call) {
    throw new Error('fetch was not called');
  }
  return { url: String(call[0]), init: call[1] ?? {} };
}

function headersOf(init: RequestInit): Record<string, string> {
  return (init.headers ?? {}) as Record<string, string>;
}

async function catchApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the request to fail');
}

afterEach(() => {
  vi.unstubAllGlobals();
  setTokenGetter(null);
});

describe('request: success', () => {
  it('API-001: calls /api + path with JSON and returns the parsed body', async () => {
    const user: UserView = {
      id: 'u1',
      email: 'a@b.c',
      role: 'PLAYER',
      plan: 'FREE',
      simulatedFailure: null,
    };
    const fetchMock = mockFetch(jsonResponse(200, user));

    const result = await request<UserView>('GET', '/auth/me');

    expect(result).toEqual(user);
    const { url, init } = lastCall(fetchMock);
    expect(url).toBe('/api/auth/me');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('API-001: sends the body as JSON with a Content-Type header', async () => {
    const fetchMock = mockFetch(jsonResponse(200, { ok: true }));

    await request('POST', '/games', { caseId: 'ceo-office' });

    const { url, init } = lastCall(fetchMock);
    expect(url).toBe('/api/games');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ caseId: 'ceo-office' }));
    expect(headersOf(init)['Content-Type']).toBe('application/json');
  });

  it('API-001: returns undefined for a 204', async () => {
    mockFetch(new Response(null, { status: 204 }));

    const result = await request<void>('DELETE', '/auth/me', {
      password: 'secret123',
    });

    expect(result).toBeUndefined();
  });
});

describe('request: errors', () => {
  it('API-010: builds an ApiError from the error body', async () => {
    mockFetch(
      jsonResponse(409, {
        statusCode: 409,
        code: 'WRONG_PHASE',
        message: 'This game is not in the investigation phase.',
      }),
    );

    const error = await catchApiError(
      request('POST', '/games/g1/investigation/turns', { text: 'x' }),
    );

    expect(error.status).toBe(409);
    expect(error.code).toBe('WRONG_PHASE');
    expect(error.message).toBe('This game is not in the investigation phase.');
    expect(error.details).toBeUndefined();
  });

  it('API-010: keeps the details of a VALIDATION_FAILED', async () => {
    const details = [{ path: 'text', message: 'Too long' }];
    mockFetch(
      jsonResponse(400, {
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        message: 'Validation failed.',
        details,
      }),
    );

    const error = await catchApiError(
      request('POST', '/games/g1/investigation/turns', { text: '' }),
    );

    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.details).toEqual(details);
  });

  it('API-011: gives INTERNAL_ERROR when the error body is not JSON', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = await catchApiError(request('GET', '/cases'));

    expect(error.status).toBe(502);
    expect(error.code).toBe('INTERNAL_ERROR');
  });

  it('API-011: gives INTERNAL_ERROR when the JSON body has no code', async () => {
    mockFetch(jsonResponse(500, { oops: true }));

    const error = await catchApiError(request('GET', '/cases'));

    expect(error.status).toBe(500);
    expect(error.code).toBe('INTERNAL_ERROR');
  });

  it('API-011: gives INTERNAL_ERROR with status 0 when fetch itself fails', async () => {
    mockFetch(new TypeError('Failed to fetch'));

    const error = await catchApiError(request('GET', '/cases'));

    expect(error.status).toBe(0);
    expect(error.code).toBe('INTERNAL_ERROR');
  });

  it('API-011: gives INTERNAL_ERROR when a 2xx body is not valid JSON', async () => {
    mockFetch(new Response('not json', { status: 200 }));

    const error = await catchApiError(request('GET', '/cases'));

    expect(error.status).toBe(200);
    expect(error.code).toBe('INTERNAL_ERROR');
  });
});

describe('request: Authorization header', () => {
  it('API-002: adds Bearer <token> when the getter returns a token', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}));
    setTokenGetter(() => 'abc.def.ghi');

    await request('GET', '/auth/me');

    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBe(
      'Bearer abc.def.ghi',
    );
  });

  it('API-002: sends no Authorization header when the getter returns null', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}));
    setTokenGetter(() => null);

    await request('GET', '/plans');

    expect(
      headersOf(lastCall(fetchMock).init)['Authorization'],
    ).toBeUndefined();
  });

  it('API-002: sends no Authorization header when no getter is set', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}));

    await request('GET', '/plans');

    expect(
      headersOf(lastCall(fetchMock).init)['Authorization'],
    ).toBeUndefined();
  });

  it('API-002: reads the token again on every request', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}));
    let token: string | null = 'first';
    setTokenGetter(() => token);

    await request('GET', '/auth/me');
    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBe(
      'Bearer first',
    );

    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    token = null;
    await request('GET', '/auth/me');
    expect(
      headersOf(lastCall(fetchMock).init)['Authorization'],
    ).toBeUndefined();
  });
});

describe('messageFor', () => {
  // Copied from the spec: the API-011 table and, for the AI_* codes, the 3.4 table.
  // The Record type makes the build fail if a code is missing here.
  const EXPECTED: Record<ErrorCode, string> = {
    VALIDATION_FAILED: 'Please check what you entered.',
    UNAUTHENTICATED: 'Please log in again.',
    INVALID_CREDENTIALS: 'Wrong email or password.',
    FORBIDDEN: 'You are not allowed to do this.',
    NOT_FOUND: 'This page does not exist.',
    EMAIL_TAKEN: 'An account already exists with this email.',
    GAME_FINISHED: 'This game is over.',
    WRONG_PHASE: 'This game has moved on. Reload the page.',
    TURN_IN_PROGRESS: 'Your previous action is still being played.',
    GAME_BLOCKED: 'The game master cannot continue this game. Start a new one.',
    ALREADY_ON_PLAN: 'You already have this plan.',
    INVALID_DISCOUNT_CODE: 'This discount code is not valid.',
    QUOTA_EXHAUSTED: 'You have used all your games for this month.',
    TOO_MANY_REQUESTS: 'Too many attempts. Wait a moment and try again.',
    AI_UNUSABLE: 'The game master got confused. Try again.',
    AI_UNAVAILABLE: 'The game master is unavailable. Your game is saved.',
    AI_CREDIT_EXHAUSTED: 'Cases are suspended for now.',
    AI_TIMEOUT: 'The game master is taking too long. Try again.',
    // Not shown to players: same text as INTERNAL_ERROR.
    SERVICE_UNAVAILABLE: 'Something went wrong. Try again.',
    INTERNAL_ERROR: 'Something went wrong. Try again.',
  };

  it.each(Object.entries(EXPECTED) as [ErrorCode, string][])(
    'API-011: %s has the exact text of the spec',
    (code, text) => {
      expect(messageFor(code)).toBe(text);
    },
  );

  it('API-011: uses the INTERNAL_ERROR message for SERVICE_UNAVAILABLE and unknown codes', () => {
    const internal = messageFor('INTERNAL_ERROR');
    expect(internal).toBe('Something went wrong. Try again.');
    expect(messageFor('SERVICE_UNAVAILABLE')).toBe(internal);
    expect(messageFor('SOMETHING_NEW' as ErrorCode)).toBe(internal);
    expect(messageFor('constructor' as ErrorCode)).toBe(internal);
  });

  it("API-051: never returns the API's message field", async () => {
    const apiMessage = 'internal detail: relation "Game" does not exist';
    mockFetch(
      jsonResponse(409, {
        statusCode: 409,
        code: 'GAME_BLOCKED',
        message: apiMessage,
      }),
    );

    const error = await catchApiError(
      request('POST', '/games/g1/investigation/turns', { text: 'x' }),
    );

    expect(error.message).toBe(apiMessage);
    expect(messageFor(error.code)).toBe(
      'The game master cannot continue this game. Start a new one.',
    );
    expect(messageFor(error.code)).not.toContain('internal detail');
  });
});
