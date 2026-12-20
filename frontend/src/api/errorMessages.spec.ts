import { describe, expect, it } from 'vitest';
import { ApiError } from './client.js';
import { errorCodeOf, messageFor } from './errorMessages.js';

describe('errorCodeOf', () => {
  it('API-051: an ApiError gives its own code', () => {
    const error = new ApiError(429, 'QUOTA_EXHAUSTED', 'Developer text.');
    expect(errorCodeOf(error)).toBe('QUOTA_EXHAUSTED');
    expect(messageFor(errorCodeOf(error))).toBe(
      'You have used all your games for this month.',
    );
  });

  it('API-051: any other error counts as INTERNAL_ERROR', () => {
    expect(errorCodeOf(new TypeError('Failed to fetch'))).toBe(
      'INTERNAL_ERROR',
    );
    expect(errorCodeOf('oops')).toBe('INTERNAL_ERROR');
  });
});
