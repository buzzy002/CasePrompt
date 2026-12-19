import { AppException } from '../common/errors.js';
import { changePlanSchema, simulatedFailureSchema } from './admin.schemas.js';
import { toAdminUserView } from './admin-users.service.js';
import { UserIdPipe } from './user-id.pipe.js';

describe('UserIdPipe', () => {
  const pipe = new UserIdPipe();

  it('API-005: accepts a UUID', () => {
    expect(pipe.transform('0E9C1C2A-6D3B-4F0E-9A1B-2C3D4E5F6A7B')).toBe(
      '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
    );
  });

  it.each(['abc', '../x', '', '0e9c1c2a6d3b4f0e9a1b2c3d4e5f6a7b'])(
    'API-005: a malformed user id %j gives 404 NOT_FOUND, never 400',
    (id) => {
      let error: unknown;
      try {
        pipe.transform(id);
      } catch (e) {
        error = e;
      }
      expect((error as AppException).code).toBe('NOT_FOUND');
      expect((error as AppException).getStatus()).toBe(404);
    },
  );
});

describe('admin schemas', () => {
  it('API-030: the plan only, in capitals (DATA-002)', () => {
    expect(changePlanSchema.safeParse({ plan: 'PREMIUM' }).success).toBe(true);
    expect(changePlanSchema.safeParse({ plan: 'premium' }).success).toBe(false);
    expect(
      changePlanSchema.safeParse({ plan: 'FREE', role: 'ADMINISTRATOR' })
        .success,
    ).toBe(false);
  });

  it('API-031: one of the four kinds or null; the key is required', () => {
    for (const kind of [
      'TIMEOUT',
      'UNAVAILABLE',
      'CREDIT_EXHAUSTED',
      'UNUSABLE',
      null,
    ]) {
      expect(simulatedFailureSchema.safeParse({ kind }).success).toBe(true);
    }
    expect(simulatedFailureSchema.safeParse({}).success).toBe(false);
    expect(simulatedFailureSchema.safeParse({ kind: 'OTHER' }).success).toBe(
      false,
    );
  });
});

describe('toAdminUserView', () => {
  it('section 5.5, API-004, API-006: the five fields only, never passwordHash, date in UTC', () => {
    const row = {
      id: 'u1',
      email: 'a@b.test',
      role: 'PLAYER' as const,
      plan: 'FREE' as const,
      createdAt: new Date('2026-12-01T10:00:00+01:00'),
      passwordHash: 'SECRET',
      simulatedFailure: null,
    };
    expect(toAdminUserView(row)).toEqual({
      id: 'u1',
      email: 'a@b.test',
      role: 'PLAYER',
      plan: 'FREE',
      createdAt: '2026-12-01T09:00:00.000Z',
    });
  });
});
