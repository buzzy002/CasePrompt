import type { ApiErrorBody, ErrorCode } from './types.js';

// Thrown for every failure of a request. `message` is the API's text, meant for
// developers and logs: never show it to the player, use messageFor(code) (API-051).
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: ApiErrorBody['details'];

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details?: ApiErrorBody['details'],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type TokenGetter = () => string | null;

let tokenGetter: TokenGetter | null = null;

// Called on every request, so a renewed or removed token applies at once.
// Passing null removes the getter (no Authorization header is sent).
export function setTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter;
}

type ParsedJson = { ok: true; value: unknown } | { ok: false };

function parseJson(text: string): ParsedJson {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Builds the error of a non-2xx response from the API-010 body. A body that is not
// JSON, or has no string "code", gives INTERNAL_ERROR with the real HTTP status.
function buildApiError(status: number, text: string): ApiError {
  const parsed = parseJson(text);
  if (parsed.ok && isRecord(parsed.value)) {
    const { code, message, details } = parsed.value;
    if (typeof code === 'string') {
      return new ApiError(
        status,
        // The runtime value may be a code this build does not know: messageFor() handles it.
        code as ErrorCode,
        typeof message === 'string' ? message : `HTTP ${status}`,
        Array.isArray(details)
          ? (details as ApiErrorBody['details'])
          : undefined,
      );
    }
  }
  return new ApiError(status, 'INTERNAL_ERROR', `HTTP ${status}`);
}

async function readText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

export async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenGetter?.();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch('/api' + path, init);
  } catch {
    // Network down, request aborted... Status 0: no HTTP response exists.
    throw new ApiError(0, 'INTERNAL_ERROR', 'Network error');
  }

  if (!response.ok) {
    throw buildApiError(response.status, await readText(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const parsed = parseJson(await readText(response));
  if (!parsed.ok) {
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      'The response is not valid JSON',
    );
  }
  return parsed.value as T;
}
