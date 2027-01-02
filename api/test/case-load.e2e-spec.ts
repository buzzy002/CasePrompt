// Database tests of the loader (step B6). They run in a schema of their own, because
// `case:load --all` retires every case without a file (CASE-037), those of the other
// tests included. Needs a PostgreSQL at DATABASE_URL (see api/README.md).
import { randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seed, SeedCaseRefusedError } from '../prisma/seed.js';
import { parseCaseLoadArgs, runCaseLoad } from '../src/cases/case-load.js';
import { CaseLoadError, loadCase } from '../src/cases/case.loader.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  assertGameInvariants,
  type CaseFile,
  createAiCall,
  createCase,
  createGame,
  createIsolatedDatabase,
  createTurn,
  createUser,
  type IsolatedDatabase,
  TEST_IMAGES_DIR,
  testCaseFile,
} from './factories/index.js';

let database: IsolatedDatabase;
let prisma: PrismaClient;

beforeAll(async () => {
  database = await createIsolatedDatabase();
  prisma = database.prisma;
}, 60_000);

afterAll(async () => {
  await database?.drop();
});

const imagesDir = TEST_IMAGES_DIR;

/** The test case under a unique id. */
function uniqueFile(): CaseFile {
  return { ...testCaseFile(), id: `test-${randomUUID()}` };
}

function load(file: unknown, options: { resetGames?: boolean } = {}) {
  return loadCase(prisma, file, { imagesDir, ...options });
}

/** A loaded case with one game in progress. */
async function caseWithGame() {
  const file = uniqueFile();
  await load(file);
  const user = await createUser(prisma);
  const game = await createGame(
    prisma,
    user,
    { id: file.id },
    { done: ['search_drawer', 'open_door'] },
  );
  return { file, user, game };
}

/** Every row of a case, UUIDs and dates included. */
function rowsOf(id: string) {
  const byCode = { orderBy: { code: 'asc' } } as const;
  return prisma.case.findUnique({
    where: { id },
    include: {
      actions: {
        ...byCode,
        include: {
          requires: byCode,
          requiresItems: byCode,
          helpedBy: byCode,
          gives: byCode,
        },
      },
      items: byCode,
      endings: { ...byCode, include: { requiresItems: byCode } },
    },
  });
}

/** The same without what differs between two copies of a case: UUIDs, dates, case id. */
async function contentOf(id: string): Promise<unknown> {
  const generated = ['id', 'caseId', 'createdAt', 'updatedAt'];
  return JSON.parse(
    JSON.stringify(await rowsOf(id), (key, value: unknown) =>
      generated.includes(key) ? undefined : value,
    ),
  );
}

async function refusal(promise: Promise<unknown>): Promise<CaseLoadError> {
  const error: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(CaseLoadError);
  return error as CaseLoadError;
}

/** The client, except that writing the ending `convicted`, the last row, fails. */
function failingClient(): PrismaClient {
  const fail = ({ args, query }: { args: unknown; query: unknown }) => {
    if (JSON.stringify(args).includes('"convicted"')) {
      throw new Error('mid-import failure');
    }
    return (query as (a: unknown) => Promise<unknown>)(args);
  };
  return prisma.$extends({
    query: { ending: { create: fail as never, update: fail as never } },
  }) as unknown as PrismaClient;
}

describe('loadCase', () => {
  it('CASE-030, CASE-035, DATA-003: writes the same rows as createCase', async () => {
    const file = uniqueFile();
    expect(await load(file)).toEqual({
      id: file.id,
      status: 'created',
      deletedGames: 0,
    });
    const created = await createCase(prisma, testCaseFile());
    const content = await contentOf(file.id);
    expect(content).toEqual(await contentOf(created.id));
    expect(content).toMatchObject({ active: true, title: file.title });
  });

  it('DATA-024: every relation links rows of the same case only, after a creation and after an update', async () => {
    /** The case of every linked row, per relation. */
    const linkedCases = async (id: string) => {
      const { actions, endings } = (await rowsOf(id))!;
      const cases = (rows: { caseId: string }[]) => rows.map((r) => r.caseId);
      return {
        requires: actions.flatMap((a) => cases(a.requires)),
        requiresItems: actions.flatMap((a) => cases(a.requiresItems)),
        helpedBy: actions.flatMap((a) => cases(a.helpedBy)),
        gives: actions.flatMap((a) => cases(a.gives)),
        endings: endings.flatMap((e) => cases(e.requiresItems)),
      };
    };
    const times = (id: string, count: number) => Array<string>(count).fill(id);

    // Another case with the same codes: a link by code alone could reach its rows.
    const other = uniqueFile();
    await load(other);
    const file = uniqueFile();
    await load(file);
    expect(await linkedCases(file.id)).toEqual({
      requires: times(file.id, 1),
      requiresItems: times(file.id, 1),
      helpedBy: times(file.id, 1),
      gives: times(file.id, 4),
      endings: times(file.id, 2),
    });

    file.actions.open_chest.requires = ['open_door', 'search_drawer'];
    file.actions.open_chest.requires_items = ['key'];
    file.actions.open_door.helped_by = ['key', 'knife'];
    file.actions.open_door.gives = ['key'];
    file.endings.acquitted.requires_items = ['letter', 'knife'];
    await load(file);
    expect(await linkedCases(file.id)).toEqual({
      requires: times(file.id, 2),
      requiresItems: times(file.id, 2),
      helpedBy: times(file.id, 2),
      gives: times(file.id, 5),
      endings: times(file.id, 3),
    });
    expect(await linkedCases(other.id)).toMatchObject({
      gives: times(other.id, 4),
    });
  });

  it('2.3: stores every string trimmed', async () => {
    const file = uniqueFile();
    file.title = '  Padded title ';
    file.items.key.name = ' Brass key\n';
    await load(file);
    expect(await contentOf(file.id)).toMatchObject({
      title: 'Padded title',
      items: [{ name: 'Brass key' }, {}, {}],
    });
  });

  it('CASE-034: reloading an unchanged file writes nothing, with or without games', async () => {
    const { file } = await caseWithGame();
    const before = await rowsOf(file.id);
    expect((await load(file)).status).toBe('unchanged');
    // The order of a list means nothing.
    file.actions.search_drawer.gives!.reverse();
    expect((await load(file)).status).toBe('unchanged');
    // `updatedAt` included.
    expect(await rowsOf(file.id)).toEqual(before);
  });

  it('CASE-031: refuses an invalid file with every error, and writes nothing', async () => {
    const file = uniqueFile();
    file.actions.open_chest.requires = ['open_dor'];
    file.action_limit = 1;
    const { errors } = await refusal(load(file));
    expect(errors.map((e) => e.path)).toEqual([
      'actions.open_chest.requires[0]',
      'action_limit',
    ]);
    expect(await rowsOf(file.id)).toBeNull();
  });

  it('CASE-033: a failure in the middle of a new case leaves nothing', async () => {
    const file = uniqueFile();
    await expect(
      loadCase(failingClient(), file, { imagesDir }),
    ).rejects.toThrow('mid-import failure');
    expect(await rowsOf(file.id)).toBeNull();
    const where = { where: { caseId: file.id } };
    expect(await prisma.action.count(where)).toBe(0);
    expect(await prisma.item.count(where)).toBe(0);
  });

  it('CASE-033, CASE-036: a failure in the middle of an update leaves the case and its games as they were', async () => {
    const { file, game } = await caseWithGame();
    const before = await rowsOf(file.id);
    file.title = 'Another title';
    file.actions.open_door.result = 'Another result.';
    file.endings.convicted.text = 'Another text.';
    await expect(
      loadCase(failingClient(), file, { imagesDir, resetGames: true }),
    ).rejects.toThrow('mid-import failure');
    expect(await rowsOf(file.id)).toEqual(before);
    await assertGameInvariants(prisma, game.id);
  });

  /** Each change CASE-034 refuses, and the paths the error must name. */
  const forbidden: [string, (file: CaseFile) => void, string[]][] = [
    [
      'removing an action',
      (f) => {
        delete f.actions.read_letter;
      },
      ['actions.read_letter'],
    ],
    [
      'renaming an action',
      (f) => {
        f.actions.read_note = f.actions.read_letter;
        delete f.actions.read_letter;
      },
      ['actions.read_letter'],
    ],
    [
      'removing an item',
      (f) => {
        f.actions.search_drawer.gives = ['key'];
        delete f.items.knife;
        delete f.endings.doubt;
      },
      ['actions.search_drawer.gives', 'items.knife', 'endings.doubt'],
    ],
    [
      'renaming an ending',
      (f) => {
        f.endings.guilty = f.endings.convicted;
        delete f.endings.convicted;
      },
      ['endings.convicted'],
    ],
    [
      'lowering action_limit',
      (f) => {
        f.action_limit = 19;
      },
      ['action_limit'],
    ],
    [
      'changing side',
      (f) => {
        f.side = 'PROSECUTION';
      },
      ['side'],
    ],
    [
      'changing evidence',
      (f) => {
        f.items.knife.evidence = false;
      },
      ['items.knife.evidence'],
    ],
    [
      'changing outcome',
      (f) => {
        f.endings.doubt.outcome = 'LOSS';
      },
      ['endings.doubt.outcome'],
    ],
    [
      'changing requires',
      (f) => {
        f.actions.open_chest.requires = ['open_door', 'search_drawer'];
      },
      ['actions.open_chest.requires'],
    ],
    [
      "changing an action's requires_items",
      (f) => {
        f.actions.open_chest.requires_items = ['key'];
      },
      ['actions.open_chest.requires_items'],
    ],
    [
      'changing helped_by',
      (f) => {
        delete f.actions.open_door.helped_by;
      },
      ['actions.open_door.helped_by'],
    ],
    [
      'changing gives',
      (f) => {
        f.actions.read_letter.gives = [];
      },
      ['actions.read_letter.gives'],
    ],
    [
      "changing an ending's requires_items",
      (f) => {
        f.endings.acquitted.requires_items = ['letter', 'knife'];
      },
      ['endings.acquitted.requires_items'],
    ],
  ];

  it.each(forbidden)(
    'CASE-034: %s is refused when a game exists',
    async (_, change, paths) => {
      const { file, game } = await caseWithGame();
      const before = await rowsOf(file.id);
      change(file);
      file.title = 'A new title'; // Allowed, but the import is all or nothing.
      const { errors, message } = await refusal(load(file));
      expect(errors.map((e) => e.path)).toEqual(paths);
      paths.forEach((path) => expect(message).toContain(path));
      expect(await rowsOf(file.id)).toEqual(before);
      await assertGameInvariants(prisma, game.id);
    },
  );

  it.each(forbidden)(
    'CASE-034, DATA-024: %s is allowed without games',
    async (_, change) => {
      const file = uniqueFile();
      await load(file);
      change(file);
      expect((await load(file)).status).toBe('updated');
      // The same rows as a new case written from the changed file.
      const fresh = { ...file, id: `test-${randomUUID()}` };
      await load(fresh);
      expect(await contentOf(file.id)).toEqual(await contentOf(fresh.id));
    },
  );

  it('CASE-034: lists every forbidden change at once', async () => {
    const { file } = await caseWithGame();
    forbidden
      .filter(([name]) => /side|limit|evidence|outcome/.test(name))
      .forEach(([, change]) => change(file));
    const { errors } = await refusal(load(file));
    expect(errors).toEqual([
      { path: 'side', message: 'cannot change from DEFENCE to PROSECUTION' },
      { path: 'action_limit', message: 'cannot be lowered from 20 to 19' },
      {
        path: 'items.knife.evidence',
        message: 'cannot change from true to false',
      },
      {
        path: 'endings.doubt.outcome',
        message: 'cannot change from MIXED to LOSS',
      },
    ]);
  });

  it('CASE-034: with games, allows every text, new actions, items and endings, and a higher action_limit', async () => {
    const { file, game } = await caseWithGame();
    const before = (await rowsOf(file.id))!;
    file.title = 'T';
    file.story = { intro: 'I', truth: 'T', ai_guidance: 'G' };
    file.scene = { image: 'test-court.png', description: 'D', details: ['X'] };
    file.resolution = { character: 'C', image: 'test-office.png', tone: 'T' };
    for (const action of Object.values(file.actions)) {
      action.description = 'New description';
      action.result = 'New result';
    }
    delete file.actions.open_door.ai_hint;
    file.actions.open_chest.ai_hint = 'New hint';
    // CASE-046: added, changed and removed while a game exists.
    file.items.key = {
      name: 'New name',
      meaning: 'New meaning',
      description: 'New description',
      image: 'test-office.png',
    };
    file.items.knife.description = 'Changed description';
    delete file.items.letter.description;
    file.endings.doubt.ai_hint = 'New hint';
    file.endings.doubt.text = 'New text';
    file.action_limit = 21;
    file.items.photo = { name: 'Photo', evidence: true, meaning: 'M' };
    file.actions.open_safe = {
      description: 'A safe.',
      requires: ['open_chest'],
      requires_items: ['key'],
      helped_by: ['letter'],
      gives: ['photo'],
      result: 'A photo.',
    };
    file.endings.triumph = {
      outcome: 'WIN',
      requires_items: ['photo'],
      ai_hint: 'H',
      text: 'T',
    };
    expect((await load(file)).status).toBe('updated');

    const fresh = { ...file, id: `test-${randomUUID()}` };
    await load(fresh);
    expect(await contentOf(file.id)).toEqual(await contentOf(fresh.id));
    // The rows are updated in place: games keep pointing at them.
    const after = (await rowsOf(file.id))!;
    const seen = (code: string) => {
      const { description, image } = after.items.find((i) => i.code === code)!;
      return { description, image };
    };
    expect(seen('key')).toEqual({
      description: 'New description',
      image: 'test-office.png',
    });
    expect(seen('knife').description).toBe('Changed description');
    expect(seen('letter')).toEqual({ description: null, image: null });
    for (const { id, code } of before.actions) {
      expect(after.actions.find((a) => a.code === code)!.id).toBe(id);
    }
    // ENG-005: a running game keeps its own actionsLeft.
    const running = await prisma.game.findUniqueOrThrow({
      where: { id: game.id },
    });
    expect(running.actionsLeft).toBe(game.actionsLeft);
    await assertGameInvariants(prisma, game.id);
  });

  it('CASE-034: a game being created during the import is seen by the check', async () => {
    const file = uniqueFile();
    await load(file);
    const user = await createUser(prisma);
    let loading: Promise<CaseLoadError> | undefined;
    await prisma.$transaction(async (tx) => {
      await createGame(tx, user, { id: file.id });
      // The game is not committed yet: the import has to wait for it.
      loading = refusal(load({ ...file, side: 'PROSECUTION' }));
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    expect((await loading!).errors.map((e) => e.path)).toEqual(['side']);
  });

  it('DATA-007: the database refuses to delete an action a game has done', async () => {
    const { file } = await caseWithGame();
    await expect(
      prisma.action.deleteMany({
        where: { caseId: file.id, code: 'search_drawer' },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });
});

describe('case:load', () => {
  let casesDir: string;
  let logs: string[];
  let errors: string[];

  beforeEach(() => {
    casesDir = mkdtempSync(join(tmpdir(), 'cases-'));
    cpSync(TEST_IMAGES_DIR, join(casesDir, 'images'), { recursive: true });
    logs = [];
    errors = [];
  });

  afterEach(() => rmSync(casesDir, { recursive: true }));

  function write(file: CaseFile): string {
    const path = join(casesDir, `${file.id}.json`);
    writeFileSync(path, JSON.stringify(file));
    return path;
  }

  const run = (args: string[], isProduction = false) =>
    runCaseLoad(prisma, parseCaseLoadArgs(args)!, {
      isProduction,
      casesDir,
      log: (line) => logs.push(line),
      logError: (line) => errors.push(line),
    });

  const isActive = async (id: string) =>
    (await prisma.case.findUniqueOrThrow({ where: { id } })).active;

  it('CASE-030: loads the files given, and retires nothing', async () => {
    const [first, second, other] = [uniqueFile(), uniqueFile(), uniqueFile()];
    await load(other);
    expect(await run([write(first), write(second)])).toBe(0);
    expect(logs.slice(0, 2)).toEqual([
      `case ${first.id}: created`,
      `case ${second.id}: created`,
    ]);
    expect(await isActive(other.id)).toBe(true);
  });

  it('CASE-037, OPS-036: --all retires a case without a file, keeps its games, and makes it active again when the file is back', async () => {
    const { file: missing, game } = await caseWithGame();
    const present = uniqueFile();
    write(present);
    expect(await run(['--all'], true)).toBe(0);
    expect(await isActive(present.id)).toBe(true);
    expect(await isActive(missing.id)).toBe(false);
    expect(logs).toContain(`case ${missing.id}: retired, it has no file`);
    await assertGameInvariants(prisma, game.id);

    write(missing);
    expect(await run(['--all'], true)).toBe(0);
    expect(logs).toContain(`case ${missing.id}: updated`);
    expect(await isActive(missing.id)).toBe(true);
    expect(await isActive(present.id)).toBe(true);
  });

  it('OPS-036, CASE-034: one refused case, and the command changes nothing: no case loaded, updated or retired, no game deleted', async () => {
    const missing = uniqueFile();
    await load(missing);
    // Loaded in the order of the names: one file before the refused ones, one after.
    const created = { ...uniqueFile(), id: `a-${randomUUID()}` };
    const updated = { ...uniqueFile(), id: `z-${randomUUID()}` };
    await load(updated);
    const before = await rowsOf(updated.id);
    write(created);
    write({ ...updated, title: 'A new title' });
    const games = [await caseWithGame(), await caseWithGame()];
    const paths = games.map(({ file }) =>
      write({ ...file, side: 'PROSECUTION' }),
    );

    expect(await run(['--all'])).toBe(1);
    // CASE-031: every refusal, not only the first.
    for (const path of paths) {
      expect(
        errors.some(
          (e) => e.startsWith(path) && e.includes('side: cannot change from'),
        ),
      ).toBe(true);
    }
    expect(errors.at(-1)).toBe(
      'case:load failed: 2 case(s) refused, no case was changed.',
    );
    expect(logs).toEqual([]);
    expect(await rowsOf(created.id)).toBeNull();
    expect(await rowsOf(updated.id)).toEqual(before);
    expect(await isActive(missing.id)).toBe(true);
    for (const { game } of games) {
      await assertGameInvariants(prisma, game.id);
    }
  });

  it('CASE-031: one invalid file, and no case is loaded', async () => {
    const valid = uniqueFile();
    write(valid);
    write({ ...uniqueFile(), action_limit: 1 });
    expect(await run(['--all'])).toBe(1);
    expect(await rowsOf(valid.id)).toBeNull();
  });

  it('CASE-036: --reset-games deletes the games of the case with their turns, then allows any change', async () => {
    const { file, user, game } = await caseWithGame();
    await createTurn(prisma, game);
    const call = await createAiCall(prisma, {
      user,
      game,
    });
    const { game: otherGame } = await caseWithGame();
    delete file.actions.read_letter;
    const path = write(file);

    expect(await run([path])).toBe(1);
    expect(await run([path, '--reset-games'])).toBe(0);
    expect(logs).toContain(`case ${file.id}: updated, 1 game(s) deleted`);
    expect(await prisma.game.count({ where: { caseId: file.id } })).toBe(0);
    expect(await prisma.turn.count({ where: { gameId: game.id } })).toBe(0);
    expect((await rowsOf(file.id))!.actions).toHaveLength(3);
    // The games of the other cases stay, and so does the call log (schema: SetNull).
    await assertGameInvariants(prisma, otherGame.id);
    expect(
      await prisma.aiCall.findUniqueOrThrow({ where: { id: call.id } }),
    ).toMatchObject({ gameId: null, userId: user.id });
  });

  it('CASE-036: --reset-games is refused in production, and deletes nothing', async () => {
    const { file, game } = await caseWithGame();
    expect(await run([write(file), '--reset-games'], true)).toBe(1);
    expect(errors).toHaveLength(1);
    await assertGameInvariants(prisma, game.id);
  });

  const seedCases = () =>
    seed(
      {
        isProduction: false,
        databaseUrl: 'unused',
        seedPassword: 'test-password-123',
      },
      prisma,
      { casesDir, log: (line) => logs.push(line) },
    );

  it('CASE-001, step B6: the seed loads every case file with the loader, never a fixture, and running it again changes nothing', async () => {
    const files = [uniqueFile(), uniqueFile()];
    files.forEach(write);
    await seedCases();
    for (const { id } of files) {
      expect(logs).toContain(`case ${id}: created`);
    }
    expect(await rowsOf(testCaseFile().id)).toBeNull();

    const before = await rowsOf(files[0].id);
    logs = [];
    await seedCases();
    expect(logs).toContain(`case ${files[0].id}: unchanged`);
    expect(await rowsOf(files[0].id)).toEqual(before);
  }, 30_000);

  it('CASE-034, step B6: the seed fails when a case has games, suggests case:load --reset-games, and that command fixes it', async () => {
    const { file, game } = await caseWithGame();
    const before = await rowsOf(file.id);
    const path = write({ ...file, side: 'PROSECUTION' });

    const error: unknown = await seedCases().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SeedCaseRefusedError);
    const { message } = error as Error;
    expect(message).toContain('side: cannot change from DEFENCE');
    expect(message).toContain(`npm run case:load -- "${path}" --reset-games`);
    // The seed itself deletes nothing.
    expect(await rowsOf(file.id)).toEqual(before);
    await assertGameInvariants(prisma, game.id);

    expect(await run([path, '--reset-games'])).toBe(0);
    await expect(seedCases()).resolves.toBeUndefined();
  }, 30_000);
});
