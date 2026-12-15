import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, request, setTokenGetter } from './client'
import { messageFor } from './errorMessages'
import type { ErrorCode, UserView } from './types'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockFetch(outcome: Response | Error) {
  const fn = vi.fn<typeof fetch>()
  if (outcome instanceof Error) {
    fn.mockRejectedValue(outcome)
  } else {
    fn.mockResolvedValue(outcome)
  }
  vi.stubGlobal('fetch', fn)
  return fn
}

function lastCall(fn: ReturnType<typeof mockFetch>): { url: string; init: RequestInit } {
  const call = fn.mock.calls.at(-1)
  if (!call) {
    throw new Error('fetch was not called')
  }
  return { url: String(call[0]), init: call[1] ?? {} }
}

function headersOf(init: RequestInit): Record<string, string> {
  return (init.headers ?? {}) as Record<string, string>
}

async function catchApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) {
      return error
    }
    throw error
  }
  throw new Error('Expected the request to fail')
}

afterEach(() => {
  vi.unstubAllGlobals()
  setTokenGetter(null)
})

describe('request: success', () => {
  it('calls /api + path with JSON and returns the parsed body', async () => {
    const user: UserView = {
      id: 'u1',
      email: 'a@b.c',
      role: 'PLAYER',
      plan: 'FREE',
      simulatedFailure: null,
    }
    const fetchMock = mockFetch(jsonResponse(200, user))

    const result = await request<UserView>('GET', '/auth/me')

    expect(result).toEqual(user)
    const { url, init } = lastCall(fetchMock)
    expect(url).toBe('/api/auth/me')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  it('sends the body as JSON with a Content-Type header', async () => {
    const fetchMock = mockFetch(jsonResponse(200, { ok: true }))

    await request('POST', '/games', { caseId: 'ceo-office' })

    const { url, init } = lastCall(fetchMock)
    expect(url).toBe('/api/games')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ caseId: 'ceo-office' }))
    expect(headersOf(init)['Content-Type']).toBe('application/json')
  })

  it('returns undefined for a 204', async () => {
    mockFetch(new Response(null, { status: 204 }))

    const result = await request<void>('DELETE', '/auth/me', { password: 'secret123' })

    expect(result).toBeUndefined()
  })
})

describe('request: errors', () => {
  it('builds an ApiError from an API-010 body', async () => {
    mockFetch(
      jsonResponse(409, {
        statusCode: 409,
        code: 'WRONG_PHASE',
        message: 'This game is not in the investigation phase.',
      }),
    )

    const error = await catchApiError(request('POST', '/games/g1/investigation/turns', { text: 'x' }))

    expect(error.status).toBe(409)
    expect(error.code).toBe('WRONG_PHASE')
    expect(error.message).toBe('This game is not in the investigation phase.')
    expect(error.details).toBeUndefined()
  })

  it('keeps the details of a VALIDATION_FAILED', async () => {
    const details = [{ path: 'text', message: 'Too long' }]
    mockFetch(
      jsonResponse(400, {
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        message: 'Validation failed.',
        details,
      }),
    )

    const error = await catchApiError(request('POST', '/games/g1/investigation/turns', { text: '' }))

    expect(error.code).toBe('VALIDATION_FAILED')
    expect(error.details).toEqual(details)
  })

  it('gives INTERNAL_ERROR when the error body is not JSON', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }))

    const error = await catchApiError(request('GET', '/cases'))

    expect(error.status).toBe(502)
    expect(error.code).toBe('INTERNAL_ERROR')
  })

  it('gives INTERNAL_ERROR when the JSON body has no code', async () => {
    mockFetch(jsonResponse(500, { oops: true }))

    const error = await catchApiError(request('GET', '/cases'))

    expect(error.status).toBe(500)
    expect(error.code).toBe('INTERNAL_ERROR')
  })

  it('gives INTERNAL_ERROR with status 0 when fetch itself fails', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await catchApiError(request('GET', '/cases'))

    expect(error.status).toBe(0)
    expect(error.code).toBe('INTERNAL_ERROR')
  })

  it('gives INTERNAL_ERROR when a 2xx body is not valid JSON', async () => {
    mockFetch(new Response('not json', { status: 200 }))

    const error = await catchApiError(request('GET', '/cases'))

    expect(error.status).toBe(200)
    expect(error.code).toBe('INTERNAL_ERROR')
  })
})

describe('request: Authorization header', () => {
  it('adds Bearer <token> when the getter returns a token', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}))
    setTokenGetter(() => 'abc.def.ghi')

    await request('GET', '/auth/me')

    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBe('Bearer abc.def.ghi')
  })

  it('sends no Authorization header when the getter returns null', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}))
    setTokenGetter(() => null)

    await request('GET', '/plans')

    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBeUndefined()
  })

  it('sends no Authorization header when no getter is set', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}))

    await request('GET', '/plans')

    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBeUndefined()
  })

  it('reads the token again on every request', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}))
    let token: string | null = 'first'
    setTokenGetter(() => token)

    await request('GET', '/auth/me')
    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBe('Bearer first')

    fetchMock.mockResolvedValue(jsonResponse(200, {}))
    token = null
    await request('GET', '/auth/me')
    expect(headersOf(lastCall(fetchMock).init)['Authorization']).toBeUndefined()
  })
})

describe('messageFor', () => {
  const ALL_CODES: ErrorCode[] = [
    'VALIDATION_FAILED',
    'UNAUTHENTICATED',
    'INVALID_CREDENTIALS',
    'FORBIDDEN',
    'NOT_FOUND',
    'EMAIL_TAKEN',
    'GAME_FINISHED',
    'WRONG_PHASE',
    'TURN_IN_PROGRESS',
    'GAME_BLOCKED',
    'ALREADY_ON_PLAN',
    'INVALID_DISCOUNT_CODE',
    'QUOTA_EXHAUSTED',
    'TOO_MANY_REQUESTS',
    'AI_UNUSABLE',
    'AI_UNAVAILABLE',
    'AI_CREDIT_EXHAUSTED',
    'AI_TIMEOUT',
    'SERVICE_UNAVAILABLE',
    'INTERNAL_ERROR',
  ]

  it('has a non-empty message for every code of API-011', () => {
    for (const code of ALL_CODES) {
      expect(messageFor(code).length).toBeGreaterThan(0)
    }
  })

  it('uses the texts of API-011 and of the 3.4 table', () => {
    expect(messageFor('GAME_BLOCKED')).toBe(
      'The game master cannot continue this game. Start a new one.',
    )
    expect(messageFor('QUOTA_EXHAUSTED')).toBe('You have used all your games for this month.')
    expect(messageFor('AI_TIMEOUT')).toBe('The game master is taking too long. Try again.')
    expect(messageFor('AI_UNAVAILABLE')).toBe('The game master is unavailable. Your game is saved.')
    expect(messageFor('AI_CREDIT_EXHAUSTED')).toBe('Cases are suspended for now.')
    expect(messageFor('AI_UNUSABLE')).toBe('The game master got confused. Try again.')
  })

  it('uses the INTERNAL_ERROR message for SERVICE_UNAVAILABLE and unknown codes', () => {
    const internal = messageFor('INTERNAL_ERROR')
    expect(internal).toBe('Something went wrong. Try again.')
    expect(messageFor('SERVICE_UNAVAILABLE')).toBe(internal)
    expect(messageFor('SOMETHING_NEW' as ErrorCode)).toBe(internal)
    expect(messageFor('constructor' as ErrorCode)).toBe(internal)
  })

  it("never returns the API's message field (API-051)", async () => {
    const apiMessage = 'internal detail: relation "Game" does not exist'
    mockFetch(jsonResponse(409, { statusCode: 409, code: 'GAME_BLOCKED', message: apiMessage }))

    const error = await catchApiError(request('POST', '/games/g1/investigation/turns', { text: 'x' }))

    expect(error.message).toBe(apiMessage)
    expect(messageFor(error.code)).toBe(
      'The game master cannot continue this game. Start a new one.',
    )
    expect(messageFor(error.code)).not.toContain('internal detail')
  })
})