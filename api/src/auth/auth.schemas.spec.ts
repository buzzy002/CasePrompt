import {
  deleteAccountSchema,
  loginSchema,
  registerSchema,
} from './auth.schemas.js';

describe('auth schemas', () => {
  it('API-020: the email is trimmed and lowercased before the format check', () => {
    expect(
      registerSchema.parse({
        email: '  Ann@Test.LOCAL ',
        password: 'password1',
      }).email,
    ).toBe('ann@test.local');
    expect(
      loginSchema.parse({ email: ' ANN@test.local', password: 'x' }).email,
    ).toBe('ann@test.local');
  });

  it('API-020: refuses an invalid email or one over 254 characters', () => {
    expect(
      registerSchema.safeParse({ email: 'nope', password: 'password1' })
        .success,
    ).toBe(false);
    const long = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.ee`;
    expect(
      registerSchema.safeParse({ email: long, password: 'password1' }).success,
    ).toBe(false);
  });

  it('API-020, section 0: the sign-up password is 8 to 128 code points, never trimmed', () => {
    const ok = (password: string) =>
      registerSchema.safeParse({ email: 'a@test.local', password }).success;
    expect(ok('1234567')).toBe(false);
    expect(ok('12345678')).toBe(true);
    expect(ok('x'.repeat(128))).toBe(true);
    expect(ok('x'.repeat(129))).toBe(false);
    expect(ok('🔍'.repeat(8))).toBe(true); // 8 code points, 16 UTF-16 units
    expect(ok('🔍'.repeat(128))).toBe(true); // 128 code points, 256 units
    expect(ok('🔍'.repeat(129))).toBe(false);
    expect(ok('  12345 ')).toBe(true); // 8 as typed
    expect(
      registerSchema.parse({ email: 'a@test.local', password: ' pass word ' })
        .password,
    ).toBe(' pass word ');
  });

  it('API-003: refuses unknown fields such as a role', () => {
    expect(
      registerSchema.safeParse({
        email: 'a@test.local',
        password: 'password1',
        role: 'ADMINISTRATOR',
      }).success,
    ).toBe(false);
    expect(
      deleteAccountSchema.safeParse({ password: 'x', email: 'a@test.local' })
        .success,
    ).toBe(false);
  });

  it('API-021: account deletion needs a non-empty password, kept as typed', () => {
    expect(deleteAccountSchema.safeParse({ password: '' }).success).toBe(false);
    expect(deleteAccountSchema.parse({ password: ' p ' }).password).toBe(' p ');
  });
});
