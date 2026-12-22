import { Logger } from '@nestjs/common';
import { loadConfig } from '../config/config.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { GameStateRepository } from './game-state.repository.js';
import { TurnGuardService } from './turn-guard.service.js';

describe('TurnGuardService', () => {
  it('DATA-009: a failed lock release is logged and never hides what the turn did', async () => {
    const error = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const updateMany = vi
      .fn()
      .mockResolvedValueOnce({ count: 1 }) // the claim
      .mockRejectedValueOnce(new Error('connection lost: "player text"')); // the release
    const prisma = {
      game: {
        findFirst: vi.fn().mockResolvedValue({ id: 'g', caseId: 'c' }),
        updateMany,
      },
    } as unknown as PrismaService;
    const games = {
      loadCaseData: vi.fn().mockResolvedValue({}),
      loadGameState: vi.fn().mockResolvedValue({
        phase: 'INVESTIGATION',
        unusableAnswers: 0,
      }),
    } as unknown as GameStateRepository;
    const guard = new TurnGuardService(prisma, unitConfig(), games);

    const fn = vi.fn().mockResolvedValue('committed');
    await expect(
      guard.withTurnLock('u', 'g', 'INVESTIGATION', fn),
    ).resolves.toBe('committed');

    // The turn gets the lock it wrote, to condition its own writes on it.
    const claimedAt = (
      updateMany.mock.calls[0]![0] as { data: { turnStartedAt: Date } }
    ).data.turnStartedAt;
    expect(fn).toHaveBeenCalledWith(expect.objectContaining({ claimedAt }));
    // AI-051: the error's name only, never its message.
    expect(error).toHaveBeenCalledWith(
      'Turn lock release failed: game g, Error',
    );
    error.mockRestore();
  });
});

/** The configuration with its defaults, without any environment: no database here. */
function unitConfig() {
  return loadConfig({
    JWT_SECRET: 'x'.repeat(32),
    DATABASE_URL: 'postgresql://unused',
    AI_PROVIDER: 'fake',
  });
}
