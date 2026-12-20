import { describe, expect, it } from 'vitest';
import { ApiError } from './client.js';
import { messageFor } from './errorMessages.js';
import { formErrorsFor } from './formErrors.js';

const FIELDS = ['email', 'password'] as const;

describe('formErrorsFor', () => {
  it("API-051: the text comes from the code, never from the API's message", () => {
    const error = new ApiError(
      401,
      'INVALID_CREDENTIALS',
      'Secret developer text',
    );

    const errors = formErrorsFor(error, FIELDS);

    expect(errors.message).toBe(messageFor('INVALID_CREDENTIALS'));
    expect(errors.message).not.toContain('Secret');
    expect(errors.fields).toEqual({ email: [], password: [] });
  });

  it('API-051: an error that is not an ApiError shows the INTERNAL_ERROR text', () => {
    const errors = formErrorsFor(new TypeError('Failed to fetch'), FIELDS);

    expect(errors.message).toBe(messageFor('INTERNAL_ERROR'));
  });

  it('API-011: VALIDATION_FAILED details go under their field; others are not shown', () => {
    const error = new ApiError(400, 'VALIDATION_FAILED', 'Invalid body', [
      { path: 'email', message: 'Invalid email address' },
      { path: 'password', message: 'Too short' },
      { path: 'password', message: 'Too simple' },
      { path: '', message: 'Unrecognized key: "extra"' },
    ]);

    const errors = formErrorsFor(error, FIELDS);

    expect(errors.message).toBe(messageFor('VALIDATION_FAILED'));
    expect(errors.fields).toEqual({
      email: ['Invalid email address'],
      password: ['Too short', 'Too simple'],
    });
  });

  it('API-011: details are only read for VALIDATION_FAILED', () => {
    const error = new ApiError(409, 'EMAIL_TAKEN', 'Taken', [
      { path: 'email', message: 'Should not show' },
    ]);

    expect(formErrorsFor(error, FIELDS).fields.email).toEqual([]);
  });
});
