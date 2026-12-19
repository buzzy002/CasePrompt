import { z } from 'zod';
import { text } from '../common/text.js';

/** API-020: the longest email accepted, in code points. */
export const EMAIL_MAX = 254;
/** API-020: password length at sign-up, in code points, never trimmed. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/**
 * API-020: trimmed and lowercased, then a valid address of at most 254
 * characters, so " Ann@Mail.com " and "ann@mail.com" are the same account.
 */
const email = text({ min: 1, max: EMAIL_MAX })
  .transform((value) => value.toLowerCase())
  .pipe(z.email({ error: 'Must be a valid email address.' }));

/**
 * The password given to log in or to delete the account. No minimum length
 * beyond 1: a wrong password gets the same 401 as any other (API-020). The
 * maximum bounds the cost of hashing; no account can have a longer one.
 */
const currentPassword = text({ min: 1, max: PASSWORD_MAX, trim: false });

export const registerSchema = z.strictObject({
  email,
  // Section 0: passwords are never trimmed and are measured as typed.
  password: text({ min: PASSWORD_MIN, max: PASSWORD_MAX, trim: false }),
});
export type RegisterBody = z.output<typeof registerSchema>;

export const loginSchema = z.strictObject({ email, password: currentPassword });
export type LoginBody = z.output<typeof loginSchema>;

/** API-021: the account is deleted only after the password is given again. */
export const deleteAccountSchema = z.strictObject({
  password: currentPassword,
});
export type DeleteAccountBody = z.output<typeof deleteAccountSchema>;
