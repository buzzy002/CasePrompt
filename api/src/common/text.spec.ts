import { codePointLength, text } from './text.js';

describe('codePointLength', () => {
  it('section 0: counts an emoji as 1 character', () => {
    expect('🕵️'.length).toBeGreaterThan(1);
    expect(codePointLength('🔍')).toBe(1);
    expect(codePointLength('a🔍b')).toBe(3);
    expect(codePointLength('')).toBe(0);
    expect(codePointLength('é')).toBe(1);
  });
});

describe('text', () => {
  it('section 0: trims, then measures in code points', () => {
    const schema = text({ min: 1, max: 3 });
    expect(schema.parse('  🔍🔍🔍  ')).toBe('🔍🔍🔍');
    expect(schema.safeParse('🔍🔍🔍🔍').success).toBe(false);
    expect(schema.safeParse('   ').success).toBe(false);
  });

  it('section 0: an emoji counts as one character against max', () => {
    // Four UTF-16 units, two code points: Zod's own .max(2) would refuse it.
    expect(text({ max: 2 }).safeParse('🔍🔍').success).toBe(true);
  });

  it('section 0: passwords are never trimmed, measured as typed', () => {
    const password = text({ min: 8, trim: false });
    expect(password.parse('  secret  ')).toBe('  secret  ');
    expect(password.safeParse('  abc  ').success).toBe(false);
  });

  it('section 0: rejects non-strings', () => {
    expect(text().safeParse(42).success).toBe(false);
  });
});
