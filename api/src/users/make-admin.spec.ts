import { parseMakeAdminArgs } from './make-admin.js';

describe('parseMakeAdminArgs', () => {
  it('API-030: reads the email, trimmed and lowercased (API-020)', () => {
    expect(parseMakeAdminArgs([' Ann@Test.Local '])).toEqual({
      email: 'ann@test.local',
      demote: false,
    });
  });

  it('API-030: --demote may come before or after the email', () => {
    const expected = { email: 'ann@test.local', demote: true };
    expect(parseMakeAdminArgs(['ann@test.local', '--demote'])).toEqual(
      expected,
    );
    expect(parseMakeAdminArgs(['--demote', 'ann@test.local'])).toEqual(
      expected,
    );
  });

  it('API-030: refuses a missing email, two emails or an unknown option', () => {
    expect(parseMakeAdminArgs([])).toBeNull();
    expect(parseMakeAdminArgs(['--demote'])).toBeNull();
    expect(parseMakeAdminArgs(['a@test.local', 'b@test.local'])).toBeNull();
    expect(parseMakeAdminArgs(['a@test.local', '--force'])).toBeNull();
    expect(parseMakeAdminArgs(['  '])).toBeNull();
  });
});
