// Database tests of the test factories (step B2). Every game they write is checked
// with assertGameInvariants (ENG-001 to ENG-007, DATA-005). Each test creates its
// own rows, with unique data, and deletes only those rows: shared tables are never
// truncated. Needs a migrated PostgreSQL at DATABASE_URL (see api/README.md).
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import type { Constants } from '../../src/config/config.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import {
  assertGameInvariants,
  type CaseFile,
  type CaseOptions,
  createAiCall,
  createCase,
  createGame,
  createTestPrisma,
  createTurn,
  createUser,
  deleteTestRows,
  emptyTestRows,
  FactoryError,
  InvariantError,
  type GameOverrides,
  TEST_IMAGES_DIR,
  TEST_PASSWORD,
  type TestRows,
  testCaseFile,
  testConfig,
  toEur,
  type UserOverrides,
} from './index.js';

let prisma: PrismaClient;
let constants: Constants;
let rows: TestRows;

beforeAll(() => {
  const config = testConfig();
  constants = config.constants;
  prisma = createTestPrisma(config);
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(() => {
  rows = emptyTestRows();
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

// The factories, recording what they create for afterEach.
async function user(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

async function kase(file?: CaseFile, options?: CaseOptions) {
  const row = await createCase(prisma, file, options);
  rows.cases.push(row.id);
  return row;
}

async function game(overrides?: GameOverrides & { player?: { id: string } }) {
  const owner = overrides?.player ?? (await user());
  const content = await kase();
  const row = await createGame(prisma, owner, content, overrides);
  return { game: row, kase: content, user: owner };
}

/** The rule IDs a FactoryError names. */
async function refusal(promise: Promise<unknown>): Promise<string[]> {
  const error: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(FactoryError);
  return (error as FactoryError).problems.map((p) => p.split(':')[0]);
}

const ALL_DONE = ['search_drawer', 'open_door', 'open_chest', 'read_letter'];

describe('createUser', () => {
  it('SEC-005: stores a real PasswordHasher hash of the password', async () => {
    const row = await user();
    expect(row.passwordHash).not.toContain(TEST_PASSWORD);
    const hasher = new PasswordHasher({ logN: 10 });
    expect(await hasher.verify(TEST_PASSWORD, row.passwordHash)).toBe(true);
    expect(await hasher.verify('wrong-password', row.passwordHash)).toBe(false);
  });

  it('gives every user a unique test email, PLAYER on FREE by default', async () => {
    const [a, b] = [await user(), await user()];
    expect(a.email).toMatch(/^test-[0-9a-f-]{36}@test\.local$/);
    expect(a.email).not.toBe(b.email);
    expect(a).toMatchObject({
      role: 'PLAYER',
      plan: 'FREE',
      simulatedFailure: null,
    });
  });

  it('DATA-023: refuses a simulated failure for a user who is not an ADMINISTRATOR', async () => {
    expect(
      await refusal(createUser(prisma, { simulatedFailure: 'TIMEOUT' })),
    ).toEqual(['DATA-023']);
    const admin = await user({
      role: 'ADMINISTRATOR',
      simulatedFailure: 'TIMEOUT',
    });
    expect(admin.simulatedFailure).toBe('TIMEOUT');
    // The escape hatch, for tests of the application's own checks.
    const player = await user({ simulatedFailure: 'UNUSABLE', unsafe: true });
    expect(player.simulatedFailure).toBe('UNUSABLE');
  });
});

describe('createCase', () => {
  it('CASE-035, DATA-003: writes every action, item and ending, with its file id as code', async () => {
    const content = await kase();
    expect(content.id).toMatch(/^test-office-[0-9a-f]{12}$/);
    expect(content.actions.map((a) => a.code).sort()).toEqual(
      [...ALL_DONE].sort(),
    );
    expect(content.items.map((i) => i.code).sort()).toEqual([
      'key',
      'knife',
      'letter',
    ]);
    expect(content.endings.map((e) => e.code).sort()).toEqual([
      'acquitted',
      'convicted',
      'doubt',
    ]);
    expect(content).toMatchObject({
      title: 'Death in the test office',
      side: 'DEFENCE',
      actionLimit: 20,
      sceneImage: 'test-office.png',
      resolutionImage: 'test-court.png',
      sceneDetails: [
        'The window looks over the city, closed.',
        'The bin only holds shredded invoices.',
      ],
    });
    const knife = content.items.find((i) => i.code === 'knife');
    expect(knife).toMatchObject({ evidence: true, name: 'Knife' });
    expect(content.items.find((i) => i.code === 'key')).toMatchObject({
      evidence: false,
      meaning: null,
    });
  });

  it('DATA-024: writes every relation of the file, linking rows of the same case only', async () => {
    const content = await kase();
    const select = { select: { code: true, caseId: true } };
    const actions = await prisma.action.findMany({
      where: { caseId: content.id },
      include: {
        requires: select,
        requiresItems: select,
        helpedBy: select,
        gives: select,
      },
    });
    const byCode = new Map(actions.map((a) => [a.code, a]));
    const codes = (list: { code: string }[]) => list.map((r) => r.code).sort();
    expect(codes(byCode.get('search_drawer')!.gives)).toEqual(['key', 'knife']);
    expect(codes(byCode.get('open_door')!.helpedBy)).toEqual(['key']);
    expect(codes(byCode.get('open_chest')!.requires)).toEqual(['open_door']);
    expect(codes(byCode.get('open_chest')!.gives)).toEqual(['letter']);
    expect(codes(byCode.get('read_letter')!.requiresItems)).toEqual(['letter']);
    // An item given by two actions (ENG-050).
    expect(codes(byCode.get('read_letter')!.gives)).toEqual(['key']);
    const endings = await prisma.ending.findMany({
      where: { caseId: content.id },
      include: { requiresItems: select },
    });
    expect(
      Object.fromEntries(endings.map((e) => [e.code, codes(e.requiresItems)])),
    ).toEqual({ acquitted: ['letter'], doubt: ['knife'], convicted: [] });

    const linked = [
      ...actions.flatMap((a) => [
        ...a.requires,
        ...a.requiresItems,
        ...a.helpedBy,
        ...a.gives,
      ]),
      ...endings.flatMap((e) => e.requiresItems),
    ];
    expect(linked.every((row) => row.caseId === content.id)).toBe(true);
  });

  it('gives every case a unique id unless one is given', async () => {
    const [a, b] = [await kase(), await kase()];
    expect(a.id).not.toBe(b.id);
    const id = `test-office-${a.id.slice(-12)}x`;
    expect((await kase(undefined, { id })).id).toBe(id);
  });

  it('2.3: stores every string trimmed', async () => {
    const file = testCaseFile();
    file.title = '  Padded title  ';
    file.scene.details = ['  A padded detail  '];
    file.actions.open_door.result = '\tThe door opens.\n';
    file.items.knife.meaning = ' Planted. ';
    file.endings.convicted.text = ' Guilty. ';
    const content = await kase(file);
    expect(content.title).toBe('Padded title');
    expect(content.sceneDetails).toEqual(['A padded detail']);
    expect(content.actions.find((a) => a.code === 'open_door')!.result).toBe(
      'The door opens.',
    );
    expect(content.items.find((i) => i.code === 'knife')!.meaning).toBe(
      'Planted.',
    );
    expect(content.endings.find((e) => e.code === 'convicted')!.text).toBe(
      'Guilty.',
    );
  });

  it('CASE-022: refuses a file whose images are not in imagesDir, and writes nothing', async () => {
    const id = `test-office-${randomUUID().slice(0, 8)}`;
    rows.cases.push(id);
    const imagesDir = join(TEST_IMAGES_DIR, 'missing');
    expect(
      await refusal(createCase(prisma, testCaseFile(), { id, imagesDir })),
    ).toEqual(['CASE-022', 'CASE-022']);
    expect(await prisma.case.count({ where: { id } })).toBe(0);
  });

  it('CASE-003: refuses an image field that is not a plain file name, before any disk access', async () => {
    const file = testCaseFile();
    file.scene.image = '../test-office.png';
    file.resolution.image = 'images/test-court.png';
    const id = `test-office-${randomUUID().slice(0, 8)}`;
    rows.cases.push(id);
    // Both files exist one folder up, but the names are refused anyway.
    expect(
      await refusal(
        createCase(prisma, file, { id, imagesDir: join(TEST_IMAGES_DIR, 'x') }),
      ),
    ).toEqual(['CASE-003', 'CASE-003']);
    expect(await prisma.case.count({ where: { id } })).toBe(0);
  });

  it('CASE-020, CASE-021: refuses unknown references, and writes nothing', async () => {
    const file = testCaseFile();
    file.actions.open_chest.requires = ['open_dor'];
    file.endings.acquitted.requires_items = ['lettre'];
    const id = `test-office-${randomUUID().slice(0, 8)}`;
    rows.cases.push(id);
    expect(await refusal(createCase(prisma, file, { id }))).toEqual([
      'CASE-020',
      'CASE-021',
    ]);
    expect(await prisma.case.count({ where: { id } })).toBe(0);
  });
});

describe('createGame', () => {
  it('ENG-010: a new game starts in the investigation, with nothing done and full counters', async () => {
    const { game: row, kase: content } = await game();
    expect(row).toMatchObject({
      phase: 'INVESTIGATION',
      actionsLeft: content.actionLimit,
      resolutionTurnsLeft: constants.RESOLUTION_TURN_LIMIT,
      unusableAnswers: 0,
      endingId: null,
      finishedAt: null,
      turnStartedAt: null,
    });
    const snapshot = await assertGameInvariants(prisma, row.id);
    expect(snapshot).toMatchObject({ done: [], items: [], conditions: [] });
  });

  it('ENG-002, ENG-003: applies the done actions in order; items are the union of their gives', async () => {
    const { game: row } = await game({ done: ALL_DONE });
    const snapshot = await assertGameInvariants(prisma, row.id);
    const byTime = [...snapshot.done].sort(
      (a, b) => a.doneAt.getTime() - b.doneAt.getTime(),
    );
    expect(byTime.map((a) => a.code)).toEqual(ALL_DONE);
    expect(snapshot.items.map((i) => i.code).sort()).toEqual([
      'key',
      'knife',
      'letter',
    ]);

    // ENG-090: items are gained when the first action giving them is done.
    const gained = await prisma.gameItem.findMany({
      where: { gameId: row.id },
      include: { item: true },
      orderBy: [{ gainedAt: 'asc' }],
    });
    expect(gained.map((g) => g.item.code)).toEqual(['key', 'knife', 'letter']);
    const doneAt = new Map(byTime.map((a) => [a.code, a.doneAt.getTime()]));
    expect(gained[0].gainedAt.getTime()).toBe(doneAt.get('search_drawer'));
    expect(gained[2].gainedAt.getTime()).toBe(doneAt.get('open_chest'));
  });

  it('ENG-003: refuses an action whose requires are not done yet', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(
        createGame(prisma, owner, content, {
          done: ['open_chest', 'open_door'],
        }),
      ),
    ).toEqual(['ENG-003']);
  });

  it('ENG-003: refuses an action whose requires_items are not owned yet', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(
        createGame(prisma, owner, content, {
          done: ['read_letter', 'open_door', 'open_chest'],
        }),
      ),
    ).toEqual(['ENG-003']);
    expect(await prisma.game.count({ where: { caseId: content.id } })).toBe(0);
  });

  it('ENG-001: refuses an unknown action, or one done twice, even when unsafe', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(
        createGame(prisma, owner, content, { done: ['dance'], unsafe: true }),
      ),
    ).toEqual(['ENG-001']);
    expect(
      await refusal(
        createGame(prisma, owner, content, {
          done: ['open_door', 'open_door'],
          unsafe: true,
        }),
      ),
    ).toEqual(['ENG-001']);
  });

  it('DATA-020: conditions are stored trimmed, with positions 1 to n', async () => {
    const { game: row } = await game({
      conditions: [' Sprained ankle ', 'Soaked'],
    });
    const conditions = await prisma.condition.findMany({
      where: { gameId: row.id },
      orderBy: { position: 'asc' },
    });
    expect(conditions.map((c) => [c.position, c.text])).toEqual([
      [1, 'Sprained ankle'],
      [2, 'Soaked'],
    ]);
    await assertGameInvariants(prisma, row.id);
  });

  it('ENG-004: refuses duplicate, empty, too long or too many conditions', async () => {
    const owner = await user();
    const content = await kase();
    const refuse = (conditions: string[]) =>
      refusal(createGame(prisma, owner, content, { conditions }));
    expect(await refuse(['Tired', ' Tired'])).toEqual(['ENG-004']);
    expect(await refuse([' '])).toEqual(['ENG-004']);
    expect(
      await refuse(['x'.repeat(constants.CONDITION_MAX_LENGTH + 1)]),
    ).toEqual(['ENG-004']);
    const many = Array.from(
      { length: constants.CONDITION_MAX_COUNT + 1 },
      (_, i) => `C${i}`,
    );
    expect(await refuse(many)).toEqual(['ENG-004']);
  });

  it('ENG-006, ENG-007: a FINISHED game has an ending whose requires_items are owned, and a finishedAt', async () => {
    const { game: row } = await game({
      done: ['open_door', 'open_chest'],
      phase: 'FINISHED',
      ending: 'acquitted',
    });
    expect(row.phase).toBe('FINISHED');
    expect(row.endingId).not.toBeNull();
    expect(row.finishedAt).toBeInstanceOf(Date);
    await assertGameInvariants(prisma, row.id);
  });

  it('ENG-006, ENG-007: refuses a FINISHED game without an ending, or with an ending not earned', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(createGame(prisma, owner, content, { phase: 'FINISHED' })),
    ).toEqual(['ENG-006']);
    expect(
      await refusal(
        createGame(prisma, owner, content, {
          phase: 'FINISHED',
          ending: 'acquitted',
        }),
      ),
    ).toEqual(['ENG-007']);
    expect(
      await refusal(
        createGame(prisma, owner, content, {
          phase: 'RESOLUTION',
          ending: 'convicted',
        }),
      ),
    ).toEqual(['ENG-006']);
  });

  it('ENG-052: actionsLeft defaults to action_limit minus one turn per done action, and is never higher', async () => {
    const { game: row, kase: content } = await game({ done: ALL_DONE });
    expect(row.actionsLeft).toBe(content.actionLimit - ALL_DONE.length);
    await assertGameInvariants(prisma, row.id);

    const owner = await user();
    const other = await kase();
    expect(
      await refusal(
        createGame(prisma, owner, other, {
          done: ['open_door'],
          actionsLeft: other.actionLimit,
        }),
      ),
    ).toEqual(['ENG-052']);
    // Turns that triggered no action also count, so lower is fine.
    const lower = await createGame(prisma, owner, other, {
      done: ['open_door'],
      actionsLeft: 1,
    });
    expect(lower.actionsLeft).toBe(1);
  });

  it('ENG-076: a FINISHED game used a resolution turn to reach its ending', async () => {
    const { game: row } = await game({
      phase: 'FINISHED',
      ending: 'convicted',
    });
    expect(row.resolutionTurnsLeft).toBe(constants.RESOLUTION_TURN_LIMIT - 1);
    await assertGameInvariants(prisma, row.id);

    const owner = await user();
    const other = await kase();
    expect(
      await refusal(
        createGame(prisma, owner, other, {
          phase: 'FINISHED',
          ending: 'convicted',
          resolutionTurnsLeft: constants.RESOLUTION_TURN_LIMIT,
        }),
      ),
    ).toEqual(['ENG-076']);
    // A game still in the resolution may have every turn left (ENG-010).
    const resolving = await createGame(prisma, owner, other, {
      phase: 'RESOLUTION',
    });
    expect(resolving.resolutionTurnsLeft).toBe(constants.RESOLUTION_TURN_LIMIT);
  });

  it('ENG-005, ENG-054: refuses negative counters, or an investigation with no turn left', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(createGame(prisma, owner, content, { actionsLeft: -1 })),
    ).toEqual(['ENG-005']);
    expect(
      await refusal(createGame(prisma, owner, content, { actionsLeft: 0 })),
    ).toEqual(['ENG-054']);
    const row = await createGame(prisma, owner, content, {
      phase: 'RESOLUTION',
      actionsLeft: 0,
    });
    await assertGameInvariants(prisma, row.id);
  });

  it('builds an invalid state only with unsafe, and assertGameInvariants rejects it (ENG-002, ENG-003)', async () => {
    const owner = await user();
    const content = await kase();
    expect(
      await refusal(createGame(prisma, owner, content, { items: ['letter'] })),
    ).toEqual(['ENG-002']);
    const row = await createGame(prisma, owner, content, {
      done: ['open_chest'],
      items: ['letter', 'key'],
      unsafe: true,
    });
    const error = await assertGameInvariants(prisma, row.id).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(InvariantError);
    expect((error as InvariantError).violations).toEqual([
      'ENG-003: action open_chest was done too early',
      'ENG-002: item key was given by no action',
    ]);
  });

  it('DATA-005: assertGameInvariants rejects a game that owns an item of another case', async () => {
    const { game: row } = await game();
    const other = await kase();
    const letter = other.items.find((i) => i.code === 'letter')!;
    await prisma.gameItem.create({
      data: { gameId: row.id, itemId: letter.id },
    });
    await expect(assertGameInvariants(prisma, row.id)).rejects.toThrow(
      `DATA-005: item ${other.id}/letter is not in the case`,
    );
  });

  it('ENG-005: assertGameInvariants rejects a counter that rose since the previous state', async () => {
    const { game: row } = await game({ actionsLeft: 3 });
    const previous = await assertGameInvariants(prisma, row.id);
    await prisma.game.update({
      where: { id: row.id },
      data: { actionsLeft: 4 },
    });
    await expect(
      assertGameInvariants(prisma, row.id, { previous }),
    ).rejects.toThrow('ENG-005: actionsLeft rose from 3 to 4');
  });
});

describe('createTurn', () => {
  it('ENG-055: numbers turns 1, 2, 3… across both phases', async () => {
    const { game: row } = await game({
      done: ['search_drawer'],
      phase: 'RESOLUTION',
      actionsLeft: 4,
    });
    const first = await createTurn(prisma, row, {
      phase: 'INVESTIGATION',
      actionCode: 'search_drawer',
    });
    const second = await createTurn(prisma, row, { phase: 'INVESTIGATION' });
    const third = await createTurn(prisma, row);
    expect([first, second, third].map((t) => [t.number, t.phase])).toEqual([
      [1, 'INVESTIGATION'],
      [2, 'INVESTIGATION'],
      [3, 'RESOLUTION'],
    ]);
    await assertGameInvariants(prisma, row.id);
  });

  it('ENG-053: stores the player text and narration trimmed, and the triggered action', async () => {
    const { game: row, kase: content } = await game({
      done: ['search_drawer'],
    });
    const turn = await createTurn(prisma, row, {
      text: '  I open the drawer.  ',
      narration: ' The drawer slides open. ',
      actionCode: 'search_drawer',
    });
    expect(turn).toMatchObject({
      phase: 'INVESTIGATION',
      playerText: 'I open the drawer.',
      narration: 'The drawer slides open.',
      actionId: content.actions.find((a) => a.code === 'search_drawer')!.id,
    });
    await assertGameInvariants(prisma, row.id);
  });

  it('ENG-050: refuses a triggered action that is not done, or already triggered', async () => {
    const { game: row } = await game({ done: ['search_drawer'] });
    expect(
      await refusal(createTurn(prisma, row, { actionCode: 'open_door' })),
    ).toEqual(['ENG-050']);
    await createTurn(prisma, row, { actionCode: 'search_drawer' });
    expect(
      await refusal(createTurn(prisma, row, { actionCode: 'search_drawer' })),
    ).toEqual(['ENG-050']);
  });

  it('DATA-021: a turn is never FINISHED, and a resolution turn has no action', async () => {
    const { game: row } = await game({
      done: ['search_drawer'],
      phase: 'FINISHED',
      ending: 'convicted',
    });
    // A finished game's turns default to the resolution.
    expect((await createTurn(prisma, row)).phase).toBe('RESOLUTION');
    expect(
      await refusal(createTurn(prisma, row, { phase: 'FINISHED' })),
    ).toEqual(['DATA-021']);
    expect(
      await refusal(createTurn(prisma, row, { actionCode: 'search_drawer' })),
    ).toEqual(['DATA-021']);
  });

  it('ENG-011: refuses a resolution turn in an investigation, and an investigation turn after the resolution', async () => {
    const { game: investigating } = await game();
    expect(
      await refusal(createTurn(prisma, investigating, { phase: 'RESOLUTION' })),
    ).toEqual(['ENG-011']);
    const { game: resolving } = await game({ phase: 'RESOLUTION' });
    await createTurn(prisma, resolving);
    expect(
      await refusal(createTurn(prisma, resolving, { phase: 'INVESTIGATION' })),
    ).toEqual(['ENG-011']);
  });

  it('ENG-021, ENG-035: refuses an empty or too long text or narration', async () => {
    const { game: row } = await game();
    expect(await refusal(createTurn(prisma, row, { text: '   ' }))).toEqual([
      'ENG-021',
    ]);
    expect(
      await refusal(
        createTurn(prisma, row, {
          text: 'x'.repeat(constants.PLAYER_TEXT_MAX + 1),
        }),
      ),
    ).toEqual(['ENG-021']);
    expect(
      await refusal(
        createTurn(prisma, row, {
          narration: 'x'.repeat(constants.NARRATION_MAX + 1),
        }),
      ),
    ).toEqual(['ENG-035']);
  });
});

describe('createAiCall', () => {
  async function call(overrides: Parameters<typeof createAiCall>[1]) {
    const row = await createAiCall(prisma, overrides);
    rows.aiCalls.push(row.id);
    return row;
  }

  it('DATA-022, DATA-008: a successful call has usage, no failure kind, and costEur from costUsd', async () => {
    const { game: row, user: owner } = await game();
    const logged = await call({ game: row });
    expect(logged).toMatchObject({
      userId: owner.id,
      gameId: row.id,
      phase: 'INVESTIGATION',
      success: true,
      failureKind: null,
      simulated: false,
      tokensIn: 120,
      tokensOut: 80,
    });
    expect(logged.costUsd?.toFixed(8)).toBe('0.00012000');
    expect(logged.costEur?.toFixed(8)).toBe(
      toEur('0.00012000', constants.USD_TO_EUR_RATE),
    );
  });

  it('DATA-022: a failed call has a failure kind and, by default, no usage', async () => {
    const { game: row } = await game();
    const logged = await call({ game: row, failureKind: 'TIMEOUT' });
    expect(logged).toMatchObject({
      success: false,
      failureKind: 'TIMEOUT',
      tokensIn: null,
      tokensOut: null,
      costUsd: null,
      costEur: null,
    });
    expect(
      await refusal(
        createAiCall(prisma, { game: row, success: false, failureKind: null }),
      ),
    ).toEqual(['DATA-022']);
  });

  it("AI-063, DATA-022: a simulated call is a failure without usage, in an administrator's game only", async () => {
    const admin = await user({
      role: 'ADMINISTRATOR',
      simulatedFailure: 'UNAVAILABLE',
    });
    const { game: adminGame } = await game({ player: admin });
    const logged = await call({
      game: adminGame,
      simulated: true,
      failureKind: 'UNAVAILABLE',
    });
    expect(logged).toMatchObject({
      success: false,
      simulated: true,
      tokensIn: null,
      costUsd: null,
      costEur: null,
    });
    const { game: playerGame } = await game();
    expect(
      await refusal(
        createAiCall(prisma, { game: playerGame, simulated: true }),
      ),
    ).toEqual(['AI-063']);
    expect(
      await refusal(
        createAiCall(prisma, {
          game: adminGame,
          simulated: true,
          tokensIn: 10,
        }),
      ),
    ).toEqual(['DATA-022']);
  });

  it('DATA-021: a call is never FINISHED; a finished game logs in the resolution by default', async () => {
    const { game: row } = await game({
      phase: 'FINISHED',
      ending: 'convicted',
    });
    expect((await call({ game: row })).phase).toBe('RESOLUTION');
    expect(
      await refusal(createAiCall(prisma, { game: row, phase: 'FINISHED' })),
    ).toEqual(['DATA-021']);
  });

  it('DATA-008: costEur is never given, except with unsafe', async () => {
    expect(
      await refusal(createAiCall(prisma, { costEur: '1.00000000' })),
    ).toEqual(['DATA-008']);
    const logged = await call({ costEur: '1.00000000', unsafe: true });
    expect(logged.costEur?.toFixed(8)).toBe('1.00000000');
  });
});
