import { toUserView } from './user.js';

const base = {
  id: 'u1',
  email: 'ann@test.local',
  plan: 'FREE' as const,
};

describe('toUserView', () => {
  it('API-004: maps exactly the fields of UserView (section 5.3)', () => {
    const view = toUserView({
      ...base,
      role: 'ADMINISTRATOR',
      simulatedFailure: 'TIMEOUT',
      passwordHash: 'secret',
    } as never);
    expect(view).toEqual({
      id: 'u1',
      email: 'ann@test.local',
      role: 'ADMINISTRATOR',
      plan: 'FREE',
      simulatedFailure: 'TIMEOUT',
    });
  });

  it('DATA-023: simulatedFailure is null for a user who is not an ADMINISTRATOR', () => {
    expect(
      toUserView({ ...base, role: 'PLAYER', simulatedFailure: 'UNUSABLE' })
        .simulatedFailure,
    ).toBeNull();
  });
});
