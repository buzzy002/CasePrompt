import { ApiError } from './client.js';
import type { ErrorCode } from './types.js';

// The only texts shown to the player for an error (API-051, AI-052).
// Source: "Message to the player" column of API-011 and the table of 3.4.
// The API's own "message" field is for developers and is never shown.

const INTERNAL_ERROR_MESSAGE = 'Something went wrong. Try again.';

const MESSAGES: Record<ErrorCode, string> = {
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
  // Not shown to players (API-011): same text as INTERNAL_ERROR.
  SERVICE_UNAVAILABLE: INTERNAL_ERROR_MESSAGE,
  INTERNAL_ERROR: INTERNAL_ERROR_MESSAGE,
};

export function messageFor(code: ErrorCode): string {
  // A code the front end does not know (sent by a newer API) falls back to INTERNAL_ERROR.
  // hasOwnProperty keeps names such as "constructor" from matching inherited members.
  return Object.prototype.hasOwnProperty.call(MESSAGES, code)
    ? MESSAGES[code]
    : INTERNAL_ERROR_MESSAGE;
}

// The code of a failed request. An error that is not an ApiError (network, bug) counts as
// INTERNAL_ERROR, so the player still gets a fixed text (API-051).
export function errorCodeOf(error: unknown): ErrorCode {
  return error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
}
