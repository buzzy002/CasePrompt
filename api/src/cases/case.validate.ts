import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type Node, parseTree } from 'jsonc-parser';
import { ENTRY_ID, isImageName } from './case-patterns.js';
import { caseSchema, ENTRY_ID_MESSAGE } from './case.schema.js';

/** One error of a case file (CASE-031). */
export interface CaseError {
  /** Where in the file: `actions.open_chest.requires[0]`, or `(root)`. */
  path: string;
  message: string;
}

export interface ValidateCaseOptions {
  /** CASE-022: the folder of the images. The commands always pass cases/images/. */
  imagesDir: string;
}

/** CASE-031: `['actions', 'open_chest', 'requires', 0]` as `actions.open_chest.requires[0]`. */
export function formatPath(path: readonly PropertyKey[]): string {
  let result = '';
  for (const key of path) {
    if (typeof key === 'number') {
      result += `[${key}]`;
    } else if (/^[\w$]+$/.test(String(key))) {
      result += result === '' ? String(key) : `.${String(key)}`;
    } else {
      result += `[${JSON.stringify(String(key))}]`;
    }
  }
  return result === '' ? '(root)' : result;
}

/**
 * CASE-012: the keys written twice in one object, at any level. It reads the raw text,
 * because JSON.parse silently keeps the last one. The text must already be valid JSON:
 * this parser also accepts comments and trailing commas, which a case file cannot have.
 */
export function duplicateKeyErrors(text: string): CaseError[] {
  const root = parseTree(text);
  return root === undefined ? [] : duplicateKeysIn(root, []);
}

function duplicateKeysIn(node: Node, path: PropertyKey[]): CaseError[] {
  const children = node.children ?? [];
  if (node.type === 'array') {
    return children.flatMap((child, i) => duplicateKeysIn(child, [...path, i]));
  }
  if (node.type !== 'object') {
    return [];
  }
  const errors: CaseError[] = [];
  const seen = new Set<string>();
  for (const property of children) {
    const [keyNode, value] = property.children ?? [];
    const key = keyNode.value as string;
    if (seen.has(key)) {
      errors.push({
        path: formatPath([...path, key]),
        message: 'duplicate key',
      });
    }
    seen.add(key);
    errors.push(...duplicateKeysIn(value, [...path, key]));
  }
  return errors;
}

/**
 * Validates a parsed case file against section 2.4 and returns every error at once
 * (CASE-031), or `[]` when the file is valid. The reference and game-design rules also
 * run when the shape is wrong, on every part of the file that can be read. CASE-012 is
 * the one rule a parsed value cannot show: see duplicateKeyErrors.
 */
export function validateCase(
  json: unknown,
  { imagesDir }: ValidateCaseOptions,
): CaseError[] {
  return [
    ...shapeErrors(json),
    ...ruleErrors(readContent(json), imagesDir).map(({ path, message }) => ({
      path: formatPath(path),
      message,
    })),
  ];
}

/** CASE-010: the errors of the schema, one per unknown field. */
function shapeErrors(json: unknown): CaseError[] {
  const { error } = caseSchema.safeParse(json, {
    // JSON has no undefined: the field is missing.
    error: (issue) => (issue.input === undefined ? 'Required.' : undefined),
  });
  return (error?.issues ?? []).flatMap((issue) =>
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((key) => ({
          path: formatPath([...issue.path, key]),
          message: 'Unknown field.',
        }))
      : [{ path: formatPath(issue.path), message: issue.message }],
  );
}

// What the rules after the schema need of the file, read without trusting its shape.
// Maps rather than plain objects, so that an id such as "constructor" finds nothing
// that is not in the file.

interface IdList {
  ids: { id: string; index: number }[];
  /** False when part of the list cannot be read: the schema has reported it. */
  complete: boolean;
}

interface ActionContent {
  requires: IdList;
  requiresItems: IdList;
  helpedBy: IdList;
  gives: IdList;
}

interface EndingContent {
  outcome: unknown;
  requiresItems: IdList;
}

interface CaseContent {
  actionLimit: unknown;
  sceneImage: unknown;
  resolutionImage: unknown;
  /** Null when the dictionary itself cannot be read. */
  actions: Map<string, ActionContent> | null;
  items: Map<string, unknown> | null;
  endings: Map<string, EndingContent> | null;
}

/** The own field of an object, or undefined when there is no such thing. */
function field(value: unknown, key: string): unknown {
  return typeof value === 'object' &&
    value !== null &&
    Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readIds(owner: unknown, key: string): IdList {
  const list = field(owner, key);
  if (list === undefined) {
    return { ids: [], complete: isObject(owner) };
  }
  if (!Array.isArray(list)) {
    return { ids: [], complete: false };
  }
  const ids = list.flatMap((id: unknown, index) =>
    typeof id === 'string' ? [{ id, index }] : [],
  );
  return { ids, complete: ids.length === list.length };
}

function readDictionary<T>(
  json: unknown,
  key: string,
  read: (entry: unknown) => T,
): Map<string, T> | null {
  const dictionary = field(json, key);
  return isObject(dictionary)
    ? new Map(
        Object.entries(dictionary).map(([id, entry]) => [id, read(entry)]),
      )
    : null;
}

function readContent(json: unknown): CaseContent {
  return {
    actionLimit: field(json, 'action_limit'),
    sceneImage: field(field(json, 'scene'), 'image'),
    resolutionImage: field(field(json, 'resolution'), 'image'),
    actions: readDictionary(json, 'actions', (action) => ({
      requires: readIds(action, 'requires'),
      requiresItems: readIds(action, 'requires_items'),
      helpedBy: readIds(action, 'helped_by'),
      gives: readIds(action, 'gives'),
    })),
    items: readDictionary(json, 'items', (item) => item),
    endings: readDictionary(json, 'endings', (ending) => ({
      outcome: field(ending, 'outcome'),
      requiresItems: readIds(ending, 'requires_items'),
    })),
  };
}

interface RuleError {
  path: PropertyKey[];
  message: string;
}

const quote = (id: string) => JSON.stringify(id);

function ruleErrors(content: CaseContent, imagesDir: string): RuleError[] {
  return [
    ...checkIds(content),
    ...checkActionReferences(content),
    ...checkItemReferences(content),
    ...checkImages(content, imagesDir),
    ...checkReachable(content),
    ...checkActionLimit(content),
    ...checkItemsGiven(content),
    ...checkNoItemLoop(content),
    ...checkEndings(content),
  ];
}

/** CASE-011: an id is used in only one of the three dictionaries. */
function checkIds(content: CaseContent): RuleError[] {
  const errors: RuleError[] = [];
  const usedIn = new Map<string, string>();
  for (const name of ['actions', 'items', 'endings'] as const) {
    for (const id of content[name]?.keys() ?? []) {
      const first = usedIn.get(id);
      if (first === undefined) {
        usedIn.set(id, name);
      } else {
        errors.push({
          path: [name, id],
          message: `id ${quote(id)} is already used in ${first}`,
        });
      }
      // The schema checks the pattern of every other key: Zod drops this one unseen.
      if (id === '__proto__') {
        errors.push({ path: [name, id], message: ENTRY_ID_MESSAGE });
      }
    }
  }
  return errors;
}

/**
 * CASE-020, CASE-021: the ids of a list that are not in `known`. An id that breaks the
 * pattern of CASE-011 is left to the schema, which has already reported it.
 */
function unknownIds(
  { ids }: IdList,
  known: ReadonlyMap<string, unknown>,
  path: PropertyKey[],
  kind: 'action' | 'item',
): RuleError[] {
  return ids
    .filter(({ id }) => !known.has(id) && ENTRY_ID.test(id))
    .map(({ id, index }) => ({
      path: [...path, index],
      message: `unknown ${kind} ${quote(id)}`,
    }));
}

/** CASE-020: `requires` names other actions of the case. */
function checkActionReferences({ actions }: CaseContent): RuleError[] {
  if (actions === null) {
    return [];
  }
  return [...actions].flatMap(([id, { requires }]) => {
    const path = ['actions', id, 'requires'];
    return [
      ...unknownIds(requires, actions, path, 'action'),
      ...requires.ids
        .filter((required) => required.id === id)
        .map(({ index }) => ({
          path: [...path, index],
          message: `action ${quote(id)} cannot require itself`,
        })),
    ];
  });
}

/** CASE-021: every other list names items of the case. */
function checkItemReferences({
  actions,
  items,
  endings,
}: CaseContent): RuleError[] {
  if (items === null) {
    return [];
  }
  const check = (list: IdList, ...path: string[]) =>
    unknownIds(list, items, path, 'item');
  return [
    ...[...(actions ?? [])].flatMap(([id, action]) => [
      ...check(action.requiresItems, 'actions', id, 'requires_items'),
      ...check(action.helpedBy, 'actions', id, 'helped_by'),
      ...check(action.gives, 'actions', id, 'gives'),
    ]),
    ...[...(endings ?? [])].flatMap(([id, ending]) =>
      check(ending.requiresItems, 'endings', id, 'requires_items'),
    ),
  ];
}

/**
 * CASE-022: every image exists in the images folder. A name that is not a plain file
 * name (CASE-003) never reaches the disk: the schema has reported it.
 */
function checkImages(
  { sceneImage, resolutionImage, items }: CaseContent,
  imagesDir: string,
): RuleError[] {
  return [
    { path: ['scene', 'image'], image: sceneImage },
    { path: ['resolution', 'image'], image: resolutionImage },
    // CASE-046
    ...[...(items ?? [])].map(([id, item]) => ({
      path: ['items', id, 'image'],
      image: field(item, 'image'),
    })),
  ].flatMap(({ path, image }) =>
    typeof image === 'string' &&
    isImageName(image) &&
    !imageExists(imagesDir, image)
      ? [{ path, message: `image ${quote(image)} not found` }]
      : [],
  );
}

/** Compares with the folder's listing, so the case counts on every file system. */
function imageExists(dir: string, name: string): boolean {
  try {
    return (
      readdirSync(dir).includes(name) && statSync(join(dir, name)).isFile()
    );
  } catch {
    return false; // No such folder, or a broken link.
  }
}

/**
 * CASE-023: every action can be done, starting from nothing. References already reported
 * by CASE-020 and CASE-021 (unknown ids, an action requiring itself) are ignored, so one
 * typo is not also reported as an unreachable action.
 */
function checkReachable({ actions, items }: CaseContent): RuleError[] {
  if (actions === null) {
    return [];
  }
  const done = new Set<string>();
  const owned = new Set<string>();
  // Without every `gives`, an item cannot be said to be out of reach.
  const givesKnown = [...actions.values()].every(({ gives }) => gives.complete);

  const missing = (id: string, action: ActionContent) => [
    ...action.requires.ids
      .filter((r) => r.id !== id && actions.has(r.id) && !done.has(r.id))
      .map((r) => `action ${quote(r.id)}`),
    ...action.requiresItems.ids
      .filter((r) => givesKnown && items?.has(r.id) && !owned.has(r.id))
      .map((r) => `item ${quote(r.id)}`),
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, action] of actions) {
      if (!done.has(id) && missing(id, action).length === 0) {
        done.add(id);
        action.gives.ids.forEach((item) => owned.add(item.id));
        changed = true;
      }
    }
  }
  return [...actions]
    .filter(([id]) => !done.has(id))
    .map(([id, action]) => ({
      path: ['actions', id],
      message: `unreachable action: never gets ${missing(id, action).join(', ')}`,
    }));
}

/** CASE-024: the player can do every action in theory. */
function checkActionLimit({ actions, actionLimit }: CaseContent): RuleError[] {
  return actions !== null &&
    typeof actionLimit === 'number' &&
    actionLimit < actions.size
    ? [
        {
          path: ['action_limit'],
          message: `must be at least the number of actions (${actions.size})`,
        },
      ]
    : [];
}

/** CASE-025: every item is given by at least one action. */
function checkItemsGiven({ actions, items }: CaseContent): RuleError[] {
  const lists = actions && [...actions.values()].map(({ gives }) => gives);
  if (lists === null || !lists.every(({ complete }) => complete)) {
    return [];
  }
  const given = new Set(lists.flatMap(({ ids }) => ids.map(({ id }) => id)));
  return [...(items?.keys() ?? [])]
    .filter((id) => !given.has(id))
    .map((id) => ({
      path: ['items', id],
      message: 'no action gives this item',
    }));
}

/** CASE-026: an action does not give an item it requires. */
function checkNoItemLoop({ actions }: CaseContent): RuleError[] {
  return [...(actions ?? [])].flatMap(([id, { requiresItems, gives }]) =>
    gives.ids
      .filter((given) => requiresItems.ids.some((r) => r.id === given.id))
      .map((given) => ({
        path: ['actions', id, 'gives', given.index],
        message: `item ${quote(given.id)} is also in requires_items`,
      })),
  );
}

/** CASE-027, CASE-028, CASE-029: the endings make the trial possible to end and to win. */
function checkEndings({ endings }: CaseContent): RuleError[] {
  if (endings === null) {
    return [];
  }
  const errors: RuleError[] = [];
  const all = [...endings.values()];

  if (
    all.every(
      ({ requiresItems }) =>
        requiresItems.complete && requiresItems.ids.length > 0,
    )
  ) {
    errors.push({
      path: ['endings'],
      message: 'at least one ending must have no requires_items',
    });
  }

  const outcomes = ['WIN', 'MIXED', 'LOSS'];
  if (
    all.every(
      ({ outcome }) =>
        typeof outcome === 'string' &&
        outcome !== 'WIN' &&
        outcomes.includes(outcome),
    )
  ) {
    errors.push({
      path: ['endings'],
      message: 'at least one ending must have the outcome WIN',
    });
  }

  const seen = new Map<string, string>();
  for (const [id, { outcome, requiresItems }] of endings) {
    if (
      typeof outcome !== 'string' ||
      !outcomes.includes(outcome) ||
      !requiresItems.complete
    ) {
      continue;
    }
    // A set: neither the order nor a duplicate makes two endings different.
    const items = [...new Set(requiresItems.ids.map((r) => r.id))].sort();
    const key = JSON.stringify([outcome, items]);
    const first = seen.get(key);
    if (first === undefined) {
      seen.set(key, id);
    } else {
      errors.push({
        path: ['endings', id],
        message: `same outcome and same requires_items as ending ${quote(first)}`,
      });
    }
  }
  return errors;
}
