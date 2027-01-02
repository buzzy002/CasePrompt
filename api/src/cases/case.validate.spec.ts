import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type CaseFile,
  TEST_IMAGES_DIR,
  testCaseFile,
} from '../../test/factories/case-file.js';
import { caseJsonSchema, caseSchema } from './case.schema.js';
import {
  duplicateKeyErrors,
  formatPath,
  validateCase,
} from './case.validate.js';

/** The errors of the test case after `change`, as "<path>: <message>". */
function errorsAfter(
  change: (file: CaseFile) => void,
  imagesDir = TEST_IMAGES_DIR,
): string[] {
  const file = testCaseFile();
  change(file);
  return errorsOf(file, imagesDir);
}

function errorsOf(json: unknown, imagesDir = TEST_IMAGES_DIR): string[] {
  return validateCase(json, { imagesDir }).map(
    ({ path, message }) => `${path}: ${message}`,
  );
}

/** Sets or, with undefined, deletes a field the CaseFile type would refuse to change. */
function set(target: object, key: string, value: unknown): void {
  if (value === undefined) {
    delete (target as Record<string, unknown>)[key];
  } else {
    (target as Record<string, unknown>)[key] = value;
  }
}

const action = (extra: object = {}) => ({
  description: 'An action.',
  result: 'Done.',
  ...extra,
});

const ID_MESSAGE = 'Invalid id: must match ^[a-z][a-z0-9_]{0,49}$';

describe('validateCase', () => {
  it('the test case is valid', () => {
    expect(errorsOf(testCaseFile())).toEqual([]);
  });

  it('CASE-031: a file with three different errors reports all three', () => {
    const errors = errorsAfter((file) => {
      set(file, 'title', 12); // the schema
      file.actions.open_chest.requires = ['open_dor']; // a reference
      file.action_limit = 3; // the game design
    });
    expect(errors).toEqual([
      expect.stringMatching(/^title: /),
      'actions.open_chest.requires[0]: unknown action "open_dor"',
      'action_limit: must be at least the number of actions (4)',
    ]);
  });

  it('CASE-031: errors next to a wrong key or a wrong type are not hidden', () => {
    const errors = errorsAfter((file) => {
      set(file.actions, 'Bad Key', action({ result: '' }));
      set(file.items, 'knife', { name: 5, evidence: true });
      set(file.actions.open_door, 'helped_by', [7, 'key', 'key']);
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        `actions["Bad Key"]: ${ID_MESSAGE}`,
        'actions["Bad Key"].result: Must not be empty.',
        expect.stringMatching(/^items\.knife\.name: /),
        'items.knife.meaning: Required when evidence is true.',
        expect.stringMatching(/^actions\.open_door\.helped_by\[0\]: /),
        'actions.open_door.helped_by[2]: Duplicate id "key".',
      ]),
    );
    expect(errors).toHaveLength(6);
  });

  it('CASE-031: never throws, whatever the JSON holds', () => {
    for (const json of [null, 5, 'x', [], {}, { actions: [], items: 'x' }]) {
      expect(errorsOf(json).length).toBeGreaterThan(0);
    }
    for (const key of ['actions', 'items', 'endings', 'scene', 'resolution']) {
      for (const value of [null, 5, [], { a: null }, { a: 'x' }]) {
        const errors = errorsAfter((file) => set(file, key, value));
        expect(errors.length).toBeGreaterThan(0);
      }
    }
  });

  it('CASE-031: formats paths like actions.open_chest.requires[0]', () => {
    expect(formatPath(['actions', 'open_chest', 'requires', 0])).toBe(
      'actions.open_chest.requires[0]',
    );
    expect(formatPath(['$schema'])).toBe('$schema');
    expect(formatPath(['items', 'a.b', 'name'])).toBe('items["a.b"].name');
    expect(formatPath([])).toBe('(root)');
  });
});

describe('shape', () => {
  it('CASE-002: $schema is required, with its exact value', () => {
    expect(errorsAfter((f) => set(f, '$schema', undefined))).toEqual([
      '$schema: Required.',
    ]);
    expect(
      errorsAfter((f) => set(f, '$schema', './other.schema.json')),
    ).toEqual([expect.stringMatching(/^\$schema: /)]);
  });

  it('CASE-003: an image field is a file name only, no path', () => {
    for (const image of ['images/test-office.png', '../a.png', 'a.gif']) {
      expect(errorsAfter((f) => (f.scene.image = image))).toEqual([
        expect.stringMatching(/^scene\.image: /),
      ]);
      expect(errorsAfter((f) => (f.resolution.image = image))).toEqual([
        expect.stringMatching(/^resolution\.image: /),
      ]);
    }
  });

  it('CASE-010: an unknown field is an error at every level', () => {
    const objects: [string, (file: CaseFile) => object][] = [
      ['', (f) => f],
      ['story.', (f) => f.story],
      ['scene.', (f) => f.scene],
      ['resolution.', (f) => f.resolution],
      ['actions.open_chest.', (f) => f.actions.open_chest],
      ['items.key.', (f) => f.items.key],
      ['endings.doubt.', (f) => f.endings.doubt],
    ];
    for (const [prefix, object] of objects) {
      expect(
        errorsAfter((f) => {
          set(object(f), 'require', []);
          set(object(f), 'extra', 1);
        }),
      ).toEqual([
        `${prefix}require: Unknown field.`,
        `${prefix}extra: Unknown field.`,
      ]);
    }
    // $schema is the only exception, and only at the top level.
    expect(errorsAfter((f) => set(f.story, '$schema', 'x'))).toEqual([
      'story.$schema: Unknown field.',
    ]);
  });

  it('CASE-010: every required field of 2.3 is required', () => {
    const required: [string, string[], (file: CaseFile) => object][] = [
      [
        '',
        ['id', 'title', 'side', 'action_limit', 'story', 'scene', 'resolution'],
        (f) => f,
      ],
      ['', ['actions', 'items', 'endings'], (f) => f],
      ['story.', ['intro', 'truth', 'ai_guidance'], (f) => f.story],
      ['scene.', ['image', 'description'], (f) => f.scene],
      ['resolution.', ['character', 'image', 'tone'], (f) => f.resolution],
      [
        'actions.open_door.',
        ['description', 'result'],
        (f) => f.actions.open_door,
      ],
      ['items.key.', ['name'], (f) => f.items.key],
      [
        'endings.doubt.',
        ['outcome', 'ai_hint', 'text'],
        (f) => f.endings.doubt,
      ],
    ];
    for (const [prefix, fields, object] of required) {
      for (const name of fields) {
        expect(errorsAfter((f) => set(object(f), name, undefined))).toEqual([
          `${prefix}${name}: Required.`,
        ]);
      }
    }
  });

  it('CASE-010: optional fields get the defaults of 2.3, and texts are trimmed', () => {
    const file = testCaseFile();
    set(file.scene, 'details', undefined);
    file.title = '  A title \n';
    const parsed = caseSchema.parse(file);
    expect(parsed.title).toBe('A title');
    expect(parsed.scene.details).toEqual([]);
    expect(parsed.actions.open_door).toMatchObject({
      requires: [],
      requires_items: [],
      gives: [],
    });
    expect(parsed.items.key.evidence).toBe(false);
    expect(parsed.endings.convicted.requires_items).toEqual([]);
  });

  it('CASE-010: text limits of 2.3, in code points after trimming (section 0)', () => {
    const limits: [string, number, (file: CaseFile, text: string) => void][] = [
      ['title', 100, (f, t) => (f.title = t)],
      ['story.intro', 1000, (f, t) => (f.story.intro = t)],
      ['story.truth', 2000, (f, t) => (f.story.truth = t)],
      ['story.ai_guidance', 1000, (f, t) => (f.story.ai_guidance = t)],
      ['scene.description', 1000, (f, t) => (f.scene.description = t)],
      ['scene.details[0]', 200, (f, t) => (f.scene.details = [t])],
      ['resolution.character', 60, (f, t) => (f.resolution.character = t)],
      ['resolution.tone', 300, (f, t) => (f.resolution.tone = t)],
      [
        'actions.open_door.description',
        500,
        (f, t) => (f.actions.open_door.description = t),
      ],
      [
        'actions.open_door.ai_hint',
        300,
        (f, t) => (f.actions.open_door.ai_hint = t),
      ],
      [
        'actions.open_door.result',
        500,
        (f, t) => (f.actions.open_door.result = t),
      ],
      ['items.knife.name', 60, (f, t) => (f.items.knife.name = t)],
      ['items.knife.meaning', 300, (f, t) => (f.items.knife.meaning = t)],
      [
        'items.knife.description',
        1000,
        (f, t) => (f.items.knife.description = t),
      ],
      ['endings.doubt.ai_hint', 300, (f, t) => (f.endings.doubt.ai_hint = t)],
      ['endings.doubt.text', 3000, (f, t) => (f.endings.doubt.text = t)],
    ];
    for (const [path, max, write] of limits) {
      // An emoji is one character, two UTF-16 units.
      expect(errorsAfter((f) => write(f, ` ${'🔑'.repeat(max)}\n`))).toEqual(
        [],
      );
      expect(errorsAfter((f) => write(f, 'x'.repeat(max + 1)))).toEqual([
        `${path}: Must be at most ${max} characters long.`,
      ]);
      expect(errorsAfter((f) => write(f, ' \n '))).toEqual([
        `${path}: Must not be empty.`,
      ]);
    }
  });

  it('CASE-010: the case id follows its pattern, 1 to 50 characters', () => {
    expect(errorsAfter((f) => (f.id = 'x'.repeat(50)))).toEqual([]);
    for (const id of ['', 'x'.repeat(51), 'Office', 'a--b', 'a_b', ' a']) {
      expect(errorsAfter((f) => (f.id = id))).toEqual([
        expect.stringMatching(/^id: /),
      ]);
    }
  });

  it('CASE-010: side, outcome, evidence and action_limit have their exact types', () => {
    const wrong: [string, (file: CaseFile) => void][] = [
      ['side', (f) => set(f, 'side', 'defence')],
      ['endings.doubt.outcome', (f) => set(f.endings.doubt, 'outcome', 'DRAW')],
      ['items.key.evidence', (f) => set(f.items.key, 'evidence', 'true')],
      ['action_limit', (f) => (f.action_limit = 51)],
      ['action_limit', (f) => (f.action_limit = 10.5)],
      ['action_limit', (f) => set(f, 'action_limit', '20')],
    ];
    for (const [path, change] of wrong) {
      const errors = errorsAfter(change);
      expect(errors).toHaveLength(1);
      expect(errors[0].startsWith(`${path}: `)).toBe(true);
    }
    expect(errorsAfter((f) => (f.action_limit = 50))).toEqual([]);
    // 0 also breaks CASE-024.
    expect(errorsAfter((f) => (f.action_limit = 0))).toHaveLength(2);
  });

  it('CASE-010: the number of entries of each list and dictionary', () => {
    const fill = (count: number, entry: (index: number) => unknown) =>
      Object.fromEntries(
        Array.from({ length: count }, (_, i) => [`x${i}`, entry(i)]),
      );
    const ending = (i: number) => ({
      outcome: 'WIN',
      ai_hint: 'A hint.',
      text: 'The end.',
      // Always a different set of the three items (CASE-029).
      requires_items: ['key', 'knife', 'letter'].filter((_, b) => i & (1 << b)),
    });
    const addActions = (total: number) => (f: CaseFile) => {
      f.action_limit = 50;
      Object.assign(
        f.actions,
        fill(total - 4, () => action()),
      );
    };
    const addItems = (total: number) => (f: CaseFile) => {
      const items = fill(total - 3, () => ({ name: 'Thing' }));
      Object.assign(f.items, items);
      f.actions.search_drawer.gives!.push(...Object.keys(items));
    };

    expect(errorsAfter((f) => (f.scene.details = Array(20).fill('x')))).toEqual(
      [],
    );
    expect(errorsAfter((f) => (f.scene.details = Array(21).fill('x')))).toEqual(
      [expect.stringMatching(/^scene\.details: /)],
    );
    expect(errorsAfter(addActions(30))).toEqual([]);
    expect(errorsAfter(addActions(31))).toEqual([
      'actions: Must have 1 to 30 entries.',
    ]);
    expect(errorsAfter(addItems(30))).toEqual([]);
    expect(errorsAfter(addItems(31))).toEqual([
      'items: Must have 1 to 30 entries.',
    ]);
    expect(errorsAfter((f) => set(f, 'endings', fill(8, ending)))).toEqual([]);
    expect(errorsAfter((f) => set(f, 'endings', fill(1, ending)))).toEqual([
      'endings: Must have 2 to 10 entries.',
    ]);
    expect(errorsAfter((f) => set(f, 'endings', fill(11, ending)))).toContain(
      'endings: Must have 2 to 10 entries.',
    );
    expect(errorsAfter((f) => set(f, 'actions', {}))).toContain(
      'actions: Must have 1 to 30 entries.',
    );
    expect(errorsAfter((f) => set(f, 'items', {}))).toContain(
      'items: Must have 1 to 30 entries.',
    );
  });

  it('CASE-010: no duplicates in a list of ids', () => {
    const lists: [string, (file: CaseFile) => void][] = [
      [
        'actions.open_chest.requires[1]',
        (f) => (f.actions.open_chest.requires = ['open_door', 'open_door']),
      ],
      [
        'actions.read_letter.requires_items[1]',
        (f) => (f.actions.read_letter.requires_items = ['letter', 'letter']),
      ],
      [
        'actions.open_door.helped_by[1]',
        (f) => (f.actions.open_door.helped_by = ['key', 'key']),
      ],
      [
        'actions.open_chest.gives[1]',
        (f) => (f.actions.open_chest.gives = ['letter', 'letter']),
      ],
      [
        'endings.doubt.requires_items[1]',
        (f) => (f.endings.doubt.requires_items = ['knife', 'knife']),
      ],
    ];
    for (const [path, change] of lists) {
      expect(errorsAfter(change)).toEqual([
        expect.stringMatching(/: Duplicate id "\w+"\.$/),
      ]);
      expect(errorsAfter(change)[0].startsWith(`${path}: `)).toBe(true);
    }
  });

  it('CASE-046: description and image are optional on any item', () => {
    expect(
      errorsAfter((f) => {
        f.items.key.description = 'A small key.';
        f.items.key.image = 'test-office.png';
        delete f.items.knife.description;
      }),
    ).toEqual([]);
    expect(errorsAfter((f) => (f.items.key.description = '  '))).toHaveLength(
      1,
    );
    // CASE-003: a file name, never a path.
    expect(errorsAfter((f) => (f.items.key.image = '../key.png'))).toHaveLength(
      1,
    );
  });

  it('CASE-010: meaning is required when evidence is true, optional otherwise', () => {
    expect(
      errorsAfter((f) => set(f.items.knife, 'meaning', undefined)),
    ).toEqual(['items.knife.meaning: Required when evidence is true.']);
    expect(errorsAfter((f) => (f.items.key.evidence = false))).toEqual([]);
    expect(errorsAfter((f) => (f.items.key.meaning = 'Opens.'))).toEqual([]);
  });

  it('CASE-011: action, item and ending ids follow the pattern', () => {
    for (const id of ['Open', '1st', '_a', 'a-b', 'é', '', 'x'.repeat(51)]) {
      const path = (dictionary: string) => formatPath([dictionary, id]);
      expect(errorsAfter((f) => set(f.actions, id, action()))).toEqual([
        `${path('actions')}: ${ID_MESSAGE}`,
      ]);
      expect(errorsAfter((f) => set(f.items, id, { name: 'Thing' }))).toContain(
        `${path('items')}: ${ID_MESSAGE}`,
      );
      expect(
        errorsAfter((f) =>
          set(f.endings, id, { outcome: 'WIN', ai_hint: 'A', text: 'B' }),
        ),
      ).toEqual([`${path('endings')}: ${ID_MESSAGE}`]);
    }
    expect(
      errorsAfter((f) => set(f.actions, 'x'.repeat(50), action())),
    ).toEqual([]);
  });

  it('CASE-011: ids that exist on every JavaScript object are plain ids', () => {
    // "constructor" follows the pattern: valid when declared, unknown when not.
    expect(errorsAfter((f) => set(f.actions, 'constructor', action()))).toEqual(
      [],
    );
    expect(
      errorsAfter((f) => (f.actions.open_chest.requires = ['constructor'])),
    ).toEqual(['actions.open_chest.requires[0]: unknown action "constructor"']);
    // JSON.parse makes "__proto__" an own key, which Zod drops without an error.
    const json: unknown = JSON.parse(
      JSON.stringify(testCaseFile()).replace(
        '"actions":{',
        `"actions":{"__proto__":${JSON.stringify(action())},`,
      ),
    );
    expect(errorsOf(json)).toEqual([`actions.__proto__: ${ID_MESSAGE}`]);
  });

  it('CASE-011: an id is not used in two of the three dictionaries', () => {
    expect(errorsAfter((f) => (f.actions.key = action()))).toEqual([
      'items.key: id "key" is already used in actions',
    ]);
    expect(
      errorsAfter((f) => {
        f.endings.open_door = { ...f.endings.convicted, outcome: 'WIN' };
        f.endings.knife = { ...f.endings.convicted, outcome: 'MIXED' };
      }),
    ).toEqual([
      'endings.open_door: id "open_door" is already used in actions',
      'endings.knife: id "knife" is already used in items',
    ]);
  });
});

describe('duplicateKeyErrors', () => {
  const text = () => JSON.stringify(testCaseFile());
  /** The test case as text, with `added` written at the start of the object at `at`. */
  const withText = (at: string, added: string) => {
    expect(text().split(at)).toHaveLength(2);
    return text().replace(at, () => at + added);
  };

  it('CASE-012: an id used twice in one dictionary', () => {
    const twice = withText(
      '"actions":{',
      `"open_door":${JSON.stringify(action())},`,
    );
    expect(duplicateKeyErrors(twice)).toEqual([
      { path: 'actions.open_door', message: 'duplicate key' },
    ]);
    // Why the raw text is needed: once parsed, nothing shows.
    expect(errorsOf(JSON.parse(twice))).toEqual([]);
  });

  it('CASE-012: a field written twice in one object, at any level', () => {
    expect(
      duplicateKeyErrors(withText('"open_chest":{', '"gives":[],')),
    ).toEqual([{ path: 'actions.open_chest.gives', message: 'duplicate key' }]);
    expect(duplicateKeyErrors(`{"title":"A",${text().slice(1)}`)).toEqual([
      { path: 'title', message: 'duplicate key' },
    ]);
    expect(duplicateKeyErrors('{"a":[{},{"b":1,"b":2}]}')).toEqual([
      { path: 'a[1].b', message: 'duplicate key' },
    ]);
    // The same key, once written with an escape.
    expect(duplicateKeyErrors('{"a":1,"\\u0061":2}')).toEqual([
      { path: 'a', message: 'duplicate key' },
    ]);
  });

  it('CASE-012: the same key in two different objects is valid', () => {
    // Every action has a "description" and a "result".
    expect(duplicateKeyErrors(text())).toEqual([]);
    expect(duplicateKeyErrors('{"a":{"x":1},"b":{"x":1,"a":2}}')).toEqual([]);
  });
});

describe('references', () => {
  it('CASE-020: requires names actions of the case, not the action itself', () => {
    expect(
      errorsAfter((f) => (f.actions.open_chest.requires = ['open_dor'])),
    ).toEqual(['actions.open_chest.requires[0]: unknown action "open_dor"']);
    // An item is not an action.
    expect(
      errorsAfter(
        (f) => (f.actions.open_chest.requires = ['open_door', 'key']),
      ),
    ).toEqual(['actions.open_chest.requires[1]: unknown action "key"']);
    expect(
      errorsAfter((f) => (f.actions.open_door.requires = ['open_door'])),
    ).toEqual([
      'actions.open_door.requires[0]: action "open_door" cannot require itself',
    ]);
  });

  it('CASE-021: every item list names items of the case', () => {
    const lists: [string, (file: CaseFile) => void][] = [
      [
        'actions.open_door.requires_items[0]',
        (f) => (f.actions.open_door.requires_items = ['kee']),
      ],
      [
        'actions.open_door.helped_by[1]',
        (f) => (f.actions.open_door.helped_by = ['key', 'kee']),
      ],
      [
        'actions.open_door.gives[0]',
        (f) => (f.actions.open_door.gives = ['kee']),
      ],
      [
        'endings.doubt.requires_items[0]',
        (f) => (f.endings.doubt.requires_items = ['kee']),
      ],
    ];
    for (const [path, change] of lists) {
      expect(errorsAfter(change)).toEqual([`${path}: unknown item "kee"`]);
    }
  });

  it('CASE-022: every image exists in the images folder given', () => {
    expect(errorsAfter((f) => (f.scene.image = 'missing.png'))).toEqual([
      'scene.image: image "missing.png" not found',
    ]);
    expect(errorsAfter((f) => (f.resolution.image = 'missing.png'))).toEqual([
      'resolution.image: image "missing.png" not found',
    ]);
    // CASE-046
    expect(errorsAfter((f) => (f.items.key.image = 'missing.png'))).toEqual([
      'items.key.image: image "missing.png" not found',
    ]);
    const dir = mkdtempSync(join(tmpdir(), 'images-'));
    try {
      // A folder is not an image.
      mkdirSync(join(dir, 'test-office.png'));
      for (const imagesDir of [dir, join(dir, 'missing')]) {
        expect(errorsOf(testCaseFile(), imagesDir)).toEqual([
          'scene.image: image "test-office.png" not found',
          'resolution.image: image "test-court.png" not found',
        ]);
      }
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe('game design', () => {
  it('CASE-023: a cycle in requires is unreachable, and so is what depends on it', () => {
    expect(
      errorsAfter((f) => {
        f.actions.open_door.requires = ['open_chest'];
      }),
    ).toEqual([
      'actions.open_door: unreachable action: never gets action "open_chest"',
      'actions.open_chest: unreachable action: never gets action "open_door"',
      'actions.read_letter: unreachable action: never gets item "letter"',
    ]);
  });

  it('CASE-023: an item given only behind the action that needs it is unreachable', () => {
    expect(
      errorsAfter((f) => {
        // The letter is in the chest, behind the door that needs the letter.
        f.actions.open_door.requires_items = ['letter'];
      }),
    ).toEqual([
      'actions.open_door: unreachable action: never gets item "letter"',
      'actions.open_chest: unreachable action: never gets action "open_door"',
      'actions.read_letter: unreachable action: never gets item "letter"',
    ]);
  });

  it('CASE-023: helped_by never makes an action unreachable, nor does the order of the file', () => {
    expect(
      errorsAfter((f) => {
        f.actions.search_drawer.helped_by = ['letter'];
        f.actions = Object.fromEntries(Object.entries(f.actions).reverse());
      }),
    ).toEqual([]);
  });

  it('CASE-024: action_limit is at least the number of actions', () => {
    expect(errorsAfter((f) => (f.action_limit = 4))).toEqual([]);
    expect(errorsAfter((f) => (f.action_limit = 3))).toEqual([
      'action_limit: must be at least the number of actions (4)',
    ]);
  });

  it('CASE-025: every item is given by an action', () => {
    expect(errorsAfter((f) => (f.items.gun = { name: 'Gun' }))).toEqual([
      'items.gun: no action gives this item',
    ]);
  });

  it('CASE-026: an action does not give an item it requires', () => {
    expect(
      errorsAfter((f) => (f.actions.read_letter.gives = ['key', 'letter'])),
    ).toEqual([
      'actions.read_letter.gives[1]: item "letter" is also in requires_items',
    ]);
  });

  it('CASE-027: at least one ending has no requires_items', () => {
    expect(
      errorsAfter((f) => (f.endings.convicted.requires_items = ['key'])),
    ).toEqual(['endings: at least one ending must have no requires_items']);
  });

  it('CASE-028: at least one ending is a WIN', () => {
    expect(errorsAfter((f) => (f.endings.acquitted.outcome = 'LOSS'))).toEqual([
      'endings: at least one ending must have the outcome WIN',
    ]);
  });

  it('CASE-029: two endings do not share both requires_items, as a set, and outcome', () => {
    const twoEndings = (
      first: string[],
      second: string[],
      outcome: 'WIN' | 'MIXED',
    ) =>
      errorsAfter((f) => {
        f.endings.acquitted.requires_items = first;
        f.endings.doubt.requires_items = second;
        f.endings.doubt.outcome = outcome;
      });
    expect(twoEndings(['key', 'knife'], ['knife', 'key'], 'WIN')).toEqual([
      'endings.doubt: same outcome and same requires_items as ending "acquitted"',
    ]);
    expect(twoEndings(['key', 'knife'], ['knife', 'key'], 'MIXED')).toEqual([]);
    expect(twoEndings(['key', 'knife'], ['knife'], 'WIN')).toEqual([]);
  });
});

describe('caseJsonSchema', () => {
  it('CASE-002: describes the file as written: strict, defaults optional, limits included', () => {
    const schema = JSON.parse(caseJsonSchema()) as {
      required: string[];
      additionalProperties: boolean;
      properties: Record<string, Record<string, unknown>>;
    };
    expect(schema.required).toContain('$schema');
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.title).toMatchObject({
      minLength: 1,
      maxLength: 100,
    });
    expect(schema.properties.scene.required).toEqual(['image', 'description']);
    expect(schema.properties.endings).toMatchObject({
      minProperties: 2,
      maxProperties: 10,
      propertyNames: { pattern: '^[a-z][a-z0-9_]{0,49}$' },
    });
  });
});
