// Database tests of the schema of section 4.2 (chapter 4).
// They need a migrated PostgreSQL at DATABASE_URL (compose.dev.yml, then `npm run db:migrate`).
// Every test creates its own rows with random ids and deletes only those rows:
// shared tables are never truncated.
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { currentEnvironment, loadConfig } from '../src/config/config.js';
import { ConfigModule } from '../src/config/config.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Prisma error codes: unique constraint and foreign key violations.
const UNIQUE_VIOLATION = 'P2002';
const FOREIGN_KEY_VIOLATION = 'P2003';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// DATABASE_URL comes from api/.env; the other required settings get
// placeholders when unset or empty, since these tests do not use them.
function testConfig() {
  const env = currentEnvironment();
  return loadConfig({
    ...env,
    JWT_SECRET: env['JWT_SECRET']?.trim() || 'x'.repeat(32),
    AI_PROVIDER: env['AI_PROVIDER']?.trim() || 'fake',
  });
}

let prisma: PrismaService;

// Rows created by the current test, removed in afterEach.
let userIds: string[];
let caseIds: string[];
let aiCallIds: string[];

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      // DATABASE_URL comes from api/.env; the other required settings are
      // placeholders, unused by these tests.
      ConfigModule.forRoot(testConfig()),
      PrismaModule,
    ],
  }).compile();
  prisma = moduleRef.get(PrismaService);
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(() => {
  userIds = [];
  caseIds = [];
  aiCallIds = [];
});

afterEach(async () => {
  // Users first: their games and the rows below them cascade (DATA-006),
  // which releases the Restrict references to the case content (DATA-007).
  await prisma.aiCall.deleteMany({ where: { id: { in: aiCallIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.game.deleteMany({ where: { caseId: { in: caseIds } } });
  await prisma.action.deleteMany({ where: { caseId: { in: caseIds } } });
  await prisma.item.deleteMany({ where: { caseId: { in: caseIds } } });
  await prisma.ending.deleteMany({ where: { caseId: { in: caseIds } } });
  await prisma.case.deleteMany({ where: { id: { in: caseIds } } });
});

async function createUser() {
  const user = await prisma.user.create({
    data: {
      email: `${randomUUID()}@example.test`,
      passwordHash: 'not-a-real-hash',
    },
  });
  userIds.push(user.id);
  return user;
}

// One case with one action, one item and one ending.
async function createCase() {
  const id = `case-${randomUUID()}`;
  caseIds.push(id);
  return prisma.case.create({
    data: {
      id,
      title: 'Test case',
      side: 'DEFENCE',
      actionLimit: 10,
      intro: 'Intro',
      truth: 'Truth',
      aiGuidance: 'Guidance',
      sceneImage: 'scene.webp',
      sceneDescription: 'Scene',
      sceneDetails: ['A desk'],
      resolutionCharacter: 'Judge',
      resolutionImage: 'court.webp',
      resolutionTone: 'Stern',
      actions: {
        create: {
          code: 'search_desk',
          description: 'Search the desk',
          result: 'A letter',
        },
      },
      items: {
        create: {
          code: 'letter',
          name: 'Letter',
          evidence: true,
          meaning: 'Motive',
        },
      },
      endings: {
        create: {
          code: 'acquitted',
          outcome: 'WIN',
          aiHint: 'Hint',
          text: 'Acquitted',
        },
      },
    },
    include: { actions: true, items: true, endings: true },
  });
}

async function createGame(userId: string, caseId: string, endingId?: string) {
  return prisma.game.create({
    data: { userId, caseId, actionsLeft: 10, resolutionTurnsLeft: 5, endingId },
  });
}

describe('Data model (chapter 4)', () => {
  it('DATA-006: deleting a user deletes their games, turns, conditions, GameAction and GameItem rows', async () => {
    const user = await createUser();
    const kase = await createCase();
    const [action] = kase.actions;
    const [item] = kase.items;
    const [ending] = kase.endings;
    const game = await createGame(user.id, kase.id, ending.id);
    await prisma.gameAction.create({
      data: { gameId: game.id, actionId: action.id },
    });
    await prisma.gameItem.create({
      data: { gameId: game.id, itemId: item.id },
    });
    await prisma.condition.create({
      data: { gameId: game.id, text: 'Tired', position: 1 },
    });
    await prisma.turn.create({
      data: {
        gameId: game.id,
        number: 1,
        phase: 'INVESTIGATION',
        playerText: 'I search the desk',
        narration: 'You find a letter.',
        actionId: action.id,
      },
    });

    await prisma.user.delete({ where: { id: user.id } });

    expect(await prisma.game.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.gameAction.count({ where: { gameId: game.id } })).toBe(
      0,
    );
    expect(await prisma.gameItem.count({ where: { gameId: game.id } })).toBe(0);
    expect(await prisma.condition.count({ where: { gameId: game.id } })).toBe(
      0,
    );
    expect(await prisma.turn.count({ where: { gameId: game.id } })).toBe(0);
    // The case content itself is not touched.
    expect(await prisma.action.count({ where: { id: action.id } })).toBe(1);
  });

  it('DATA-006: deleting a user keeps their AiCall rows, with userId and gameId set to null', async () => {
    const user = await createUser();
    const kase = await createCase();
    const game = await createGame(user.id, kase.id);
    const call = await prisma.aiCall.create({
      data: {
        userId: user.id,
        gameId: game.id,
        phase: 'INVESTIGATION',
        model: 'test/model',
        tokensIn: 100,
        tokensOut: 50,
        costUsd: '0.00012345',
        costEur: '0.00010617',
        durationMs: 1200,
        success: true,
      },
    });
    aiCallIds.push(call.id);

    await prisma.user.delete({ where: { id: user.id } });

    const kept = await prisma.aiCall.findUnique({ where: { id: call.id } });
    expect(kept).not.toBeNull();
    expect(kept?.userId).toBeNull();
    expect(kept?.gameId).toBeNull();
    // The figures stay for the cost dashboard.
    expect(kept?.costUsd?.toString()).toBe('0.00012345');
    expect(kept?.costEur?.toString()).toBe('0.00010617');
  });

  it('DATA-007: an action referenced by a GameAction row cannot be deleted', async () => {
    const user = await createUser();
    const kase = await createCase();
    const [action] = kase.actions;
    const game = await createGame(user.id, kase.id);
    await prisma.gameAction.create({
      data: { gameId: game.id, actionId: action.id },
    });

    await expect(
      prisma.action.delete({ where: { id: action.id } }),
    ).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    expect(await prisma.action.count({ where: { id: action.id } })).toBe(1);
  });

  it('DATA-007: an action referenced by Turn.actionId cannot be deleted', async () => {
    const user = await createUser();
    const kase = await createCase();
    const [action] = kase.actions;
    const game = await createGame(user.id, kase.id);
    await prisma.turn.create({
      data: {
        gameId: game.id,
        number: 1,
        phase: 'INVESTIGATION',
        playerText: 'I search the desk',
        narration: 'Nothing yet.',
        actionId: action.id,
      },
    });

    await expect(
      prisma.action.delete({ where: { id: action.id } }),
    ).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    expect(await prisma.action.count({ where: { id: action.id } })).toBe(1);
  });

  it('DATA-007: an item referenced by a GameItem row cannot be deleted', async () => {
    const user = await createUser();
    const kase = await createCase();
    const [item] = kase.items;
    const game = await createGame(user.id, kase.id);
    await prisma.gameItem.create({
      data: { gameId: game.id, itemId: item.id },
    });

    await expect(
      prisma.item.delete({ where: { id: item.id } }),
    ).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    expect(await prisma.item.count({ where: { id: item.id } })).toBe(1);
  });

  it('DATA-007: an ending referenced by Game.endingId cannot be deleted', async () => {
    const user = await createUser();
    const kase = await createCase();
    const [ending] = kase.endings;
    await createGame(user.id, kase.id, ending.id);

    await expect(
      prisma.ending.delete({ where: { id: ending.id } }),
    ).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    expect(await prisma.ending.count({ where: { id: ending.id } })).toBe(1);
  });

  it('DATA-007: an action, item or ending that no game references can be deleted', async () => {
    const kase = await createCase();

    await prisma.action.delete({ where: { id: kase.actions[0].id } });
    await prisma.item.delete({ where: { id: kase.items[0].id } });
    await prisma.ending.delete({ where: { id: kase.endings[0].id } });

    expect(await prisma.action.count({ where: { caseId: kase.id } })).toBe(0);
    expect(await prisma.item.count({ where: { caseId: kase.id } })).toBe(0);
    expect(await prisma.ending.count({ where: { caseId: kase.id } })).toBe(0);
  });

  it('DATA-003: ids are generated UUIDs; Case.id is the file id; code is unique within its case only', async () => {
    const user = await createUser();
    const kase = await createCase();
    const game = await createGame(user.id, kase.id);
    expect(user.id).toMatch(UUID);
    expect(game.id).toMatch(UUID);
    expect(kase.actions[0].id).toMatch(UUID);
    expect(kase.id).toBe(caseIds[0]);

    await expect(
      prisma.action.create({
        data: {
          caseId: kase.id,
          code: 'search_desk',
          description: 'Again',
          result: 'Again',
        },
      }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });

    // The same code in another case is allowed.
    const other = await createCase();
    expect(other.actions[0].code).toBe(kase.actions[0].code);
  });

  it('ENG-004: Condition @@unique([gameId, text]) refuses a duplicate condition in one game, case-sensitively', async () => {
    const user = await createUser();
    const kase = await createCase();
    const game = await createGame(user.id, kase.id);
    const otherGame = await createGame(user.id, kase.id);
    await prisma.condition.create({
      data: { gameId: game.id, text: 'Tired', position: 1 },
    });

    await expect(
      prisma.condition.create({
        data: { gameId: game.id, text: 'Tired', position: 2 },
      }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });

    // The comparison is case-sensitive, and per game.
    await prisma.condition.create({
      data: { gameId: game.id, text: 'tired', position: 2 },
    });
    await prisma.condition.create({
      data: { gameId: otherGame.id, text: 'Tired', position: 1 },
    });
    expect(await prisma.condition.count({ where: { gameId: game.id } })).toBe(
      2,
    );
  });

  it('DATA-020: Condition @@unique([gameId, position]) is enforced, per game', async () => {
    const user = await createUser();
    const kase = await createCase();
    const game = await createGame(user.id, kase.id);
    const otherGame = await createGame(user.id, kase.id);
    await prisma.condition.create({
      data: { gameId: game.id, text: 'Tired', position: 1 },
    });

    await expect(
      prisma.condition.create({
        data: { gameId: game.id, text: 'Hungry', position: 1 },
      }),
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });

    // The same position in another game is allowed.
    await prisma.condition.create({
      data: { gameId: otherGame.id, text: 'Hungry', position: 1 },
    });
    expect(await prisma.condition.count({ where: { gameId: game.id } })).toBe(
      1,
    );
  });

  it('ENG-055: Turn @@unique([gameId, number]) is enforced, per game', async () => {
    const user = await createUser();
    const kase = await createCase();
    const game = await createGame(user.id, kase.id);
    const otherGame = await createGame(user.id, kase.id);
    const turn = (gameId: string) => ({
      gameId,
      number: 1,
      phase: 'INVESTIGATION' as const,
      playerText: 'Look around',
      narration: 'A quiet office.',
    });
    await prisma.turn.create({ data: turn(game.id) });

    await expect(
      prisma.turn.create({ data: turn(game.id) }),
    ).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });

    // The same number in another game is allowed.
    await prisma.turn.create({ data: turn(otherGame.id) });
    expect(await prisma.turn.count({ where: { gameId: game.id } })).toBe(1);
  });
});
