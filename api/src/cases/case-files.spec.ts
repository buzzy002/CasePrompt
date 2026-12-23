import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  TEST_IMAGES_DIR,
  testCaseFile,
} from '../../test/factories/case-file.js';
import {
  CASE_SCHEMA_FILE,
  CASES_DIR,
  isCaseSchemaFresh,
  listCaseFiles,
  runCaseCheck,
} from './case-files.js';
import { caseJsonSchema } from './case.schema.js';

describe('case:check', () => {
  let casesDir: string;

  beforeEach(() => {
    casesDir = mkdtempSync(join(tmpdir(), 'cases-'));
    mkdirSync(join(casesDir, 'images'));
    for (const image of ['test-office.png', 'test-court.png']) {
      copyFileSync(
        join(TEST_IMAGES_DIR, image),
        join(casesDir, 'images', image),
      );
    }
    writeFileSync(join(casesDir, CASE_SCHEMA_FILE), caseJsonSchema());
  });

  afterEach(() => rmSync(casesDir, { recursive: true }));

  function write(name: string, content: unknown): string {
    const path = join(casesDir, name);
    writeFileSync(
      path,
      typeof content === 'string' || Buffer.isBuffer(content)
        ? content
        : JSON.stringify(content),
    );
    return path;
  }

  function check(...files: string[]) {
    const errors: string[] = [];
    const log = vi.fn();
    const exitCode = runCaseCheck(files, {
      casesDir,
      log,
      logError: (line) => errors.push(line),
    });
    // The last line is the count.
    return { exitCode, errors: errors.slice(0, -1), log };
  }

  it('CASE-001: lists every cases/*.json except case.schema.json and subfolders', () => {
    write('b-case.json', '{}');
    write('a-case.json', '{}');
    write('notes.md', '');
    write('images/data.json', '{}');
    mkdirSync(join(casesDir, 'folder.json'));
    expect(listCaseFiles(casesDir)).toEqual([
      join(casesDir, 'a-case.json'),
      join(casesDir, 'b-case.json'),
    ]);
    expect(listCaseFiles(join(casesDir, 'missing'))).toEqual([]);
  });

  it('CASE-030: passes with no case file at all', () => {
    expect(check()).toMatchObject({ exitCode: 0, errors: [] });
  });

  it('CASE-030, CASE-032: with no argument, checks every case file', () => {
    write('test-office.json', testCaseFile());
    expect(check().exitCode).toBe(0);
    const broken = write('broken.json', {
      ...testCaseFile(),
      id: 'broken',
      action_limit: 1,
    });
    expect(check()).toMatchObject({
      exitCode: 1,
      errors: [
        `${broken}: action_limit: must be at least the number of actions (4)`,
      ],
    });
  });

  it('CASE-030: with arguments, checks only these files', () => {
    write('broken.json', '{}');
    const valid = write('test-office.json', testCaseFile());
    expect(check(valid)).toMatchObject({ exitCode: 0, errors: [] });
  });

  it('CASE-031: prints every error of every file as "<file>: <path>: <message>"', () => {
    const file = testCaseFile();
    file.actions.open_chest.requires = ['open_dor'];
    file.items.gun = { name: 'Gun' };
    const first = write('test-office.json', file);
    const second = write('other.json', {
      ...testCaseFile(),
      id: 'other',
      title: '',
    });
    expect(check(first, second)).toMatchObject({
      exitCode: 1,
      errors: [
        `${first}: actions.open_chest.requires[0]: unknown action "open_dor"`,
        `${first}: items.gun: no action gives this item`,
        `${second}: title: Must not be empty.`,
      ],
    });
  });

  it('CASE-001: the file name equals the id', () => {
    const path = write('wrong-name.json', testCaseFile());
    expect(check()).toMatchObject({
      exitCode: 1,
      errors: [
        `${path}: id: the file name must equal the id: expected "test-office.json"`,
      ],
    });
  });

  it('CASE-001: a file that is missing, not JSON or not UTF-8 is an error, and the others are still checked', () => {
    const latin1 = Buffer.from(
      JSON.stringify({ ...testCaseFile(), id: 'latin', title: 'Décès' }),
      'latin1',
    );
    const paths = [
      join(casesDir, 'missing.json'),
      write('not-json.json', '{ "id": '),
      write('latin.json', latin1),
      write('null.json', 'null'),
    ];
    const { exitCode, errors } = check(...paths);
    expect(exitCode).toBe(1);
    expect(errors).toHaveLength(4);
    paths.forEach((path, i) =>
      expect(errors[i].startsWith(`${path}: (root): `)).toBe(true),
    );
  });

  it('CASE-012: reports a duplicate key first, with the other errors of the file', () => {
    const text = JSON.stringify({ ...testCaseFile(), action_limit: 3 });
    const path = write(
      'test-office.json',
      text.replace('"key":{', '"key":{"name":"Old key"},"key":{'),
    );
    expect(check()).toMatchObject({
      exitCode: 1,
      errors: [
        `${path}: items.key: duplicate key`,
        `${path}: action_limit: must be at least the number of actions (4)`,
      ],
    });
  });

  it('CASE-012: comments and trailing commas are still refused', () => {
    const text = JSON.stringify(testCaseFile());
    for (const content of [`// A comment\n${text}`, `${text.slice(0, -1)},}`]) {
      const path = write('test-office.json', content);
      const { exitCode, errors } = check();
      expect(exitCode).toBe(1);
      expect(errors).toEqual([
        expect.stringContaining(`${path}: (root): cannot read the file: `),
      ]);
    }
  });

  it('CASE-002: fails when case.schema.json is missing or out of date', () => {
    const path = join(casesDir, CASE_SCHEMA_FILE);
    write(CASE_SCHEMA_FILE, caseJsonSchema().replaceAll('\n', '\r\n'));
    expect(check().exitCode).toBe(0);
    write(CASE_SCHEMA_FILE, '{}');
    expect(check()).toMatchObject({
      exitCode: 1,
      errors: [
        `${path}: (root): missing or out of date, run "npm run case:schema"`,
      ],
    });
    rmSync(path);
    expect(check().exitCode).toBe(1);
  });

  it('CASE-002: the committed cases/case.schema.json is up to date', () => {
    expect(isCaseSchemaFresh(CASES_DIR)).toBe(true);
  });
});
