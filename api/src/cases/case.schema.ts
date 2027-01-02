import { z } from 'zod';
import { text } from '../common/text.js';
import { CASE_ID, CASE_ID_MAX, ENTRY_ID, IMAGE } from './case-patterns.js';

// CASE-002: the one definition of the case file format (section 2.3). The JSON Schema
// for editors, cases/case.schema.json, is generated from it by `npm run case:schema`.
//
// CASE-031: every error is reported at once. Zod skips a refinement when its value already
// has a type error, so the refinements on objects and arrays below set `when`, to run
// as long as the container itself has the right type.

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const ENTRY_ID_MESSAGE = `Invalid id: must match ${ENTRY_ID.source}`;

/**
 * A required text of 1 to `max` characters after trimming (section 0). The checks of
 * `text` are code, invisible to the JSON Schema, so the limits are repeated in the
 * metadata for editors (JSON Schema also counts code points).
 */
const limitedText = (max: number) =>
  text({ min: 1, max }).meta({ minLength: 1, maxLength: max });

/** CASE-003: a file name only, no path. */
const image = z.string().regex(IMAGE);

/** A list of action or item ids: optional, `[]` by default, no duplicates. */
const idList = z
  .array(z.string().regex(ENTRY_ID, ENTRY_ID_MESSAGE))
  .superRefine(
    (ids, ctx) => {
      ids.forEach((id, index) => {
        if (ids.indexOf(id) !== index) {
          ctx.addIssue({
            code: 'custom',
            path: [index],
            message: `Duplicate id ${JSON.stringify(id)}.`,
          });
        }
      });
    },
    { when: ({ value }) => Array.isArray(value) },
  )
  .meta({ uniqueItems: true })
  .default([]);

/**
 * A dictionary of `min` to `max` entries whose keys are ids (CASE-011). The keys are
 * checked here and not by the key schema of the record: Zod does not validate the
 * value of an entry whose key is wrong, which would hide errors (CASE-031).
 */
const dictionary = <T extends z.ZodType>(entry: T, min: number, max: number) =>
  z
    .record(z.string(), entry)
    .superRefine(
      (entries, ctx) => {
        const ids = Object.keys(entries);
        for (const id of ids) {
          if (!ENTRY_ID.test(id)) {
            ctx.addIssue({
              code: 'custom',
              path: [id],
              message: ENTRY_ID_MESSAGE,
            });
          }
        }
        if (ids.length < min || ids.length > max) {
          ctx.addIssue({
            code: 'custom',
            message: `Must have ${min} to ${max} entries.`,
          });
        }
      },
      { when: ({ value }) => isObject(value) },
    )
    .meta({
      propertyNames: { pattern: ENTRY_ID.source },
      minProperties: min,
      maxProperties: max,
    });

const actionSchema = z.strictObject({
  description: limitedText(500),
  ai_hint: limitedText(300).optional(),
  requires: idList,
  requires_items: idList,
  helped_by: idList,
  gives: idList,
  result: limitedText(500),
});

const itemSchema = z
  .strictObject({
    name: limitedText(60),
    evidence: z.boolean().default(false),
    meaning: limitedText(300).optional(),
    // CASE-046: what the player sees, never what it proves.
    description: limitedText(1000).optional(),
    image: image.optional(),
  })
  .superRefine(
    (item, ctx) => {
      if (item.evidence === true && item.meaning === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['meaning'],
          message: 'Required when evidence is true.',
        });
      }
    },
    { when: ({ value }) => isObject(value) },
  )
  // The same condition, for editors.
  .meta({
    if: { properties: { evidence: { const: true } }, required: ['evidence'] },
    // The JSON Schema keyword, never awaited.
    // oxlint-disable-next-line unicorn/no-thenable
    then: { required: ['meaning'] },
  });

const endingSchema = z.strictObject({
  outcome: z.enum(['WIN', 'MIXED', 'LOSS']),
  requires_items: idList,
  ai_hint: limitedText(300),
  text: limitedText(3000),
});

/**
 * CASE-010: the shape of a case file, strict at every level. The parsed value has its
 * texts trimmed and its defaults filled in. References and game design are checked by
 * validateCase (case.validate.ts), never by this schema alone.
 */
export const caseSchema = z.strictObject({
  $schema: z.literal('./case.schema.json'),
  id: text({ max: CASE_ID_MAX, trim: false })
    .regex(CASE_ID)
    .meta({ maxLength: CASE_ID_MAX }),
  title: limitedText(100),
  side: z.enum(['DEFENCE', 'PROSECUTION']),
  action_limit: z.int().min(1).max(50),
  story: z.strictObject({
    intro: limitedText(1000),
    truth: limitedText(2000),
    ai_guidance: limitedText(1000),
  }),
  scene: z.strictObject({
    image,
    description: limitedText(1000),
    details: z.array(limitedText(200)).max(20).default([]),
  }),
  resolution: z.strictObject({
    character: limitedText(60),
    image,
    tone: limitedText(300),
  }),
  actions: dictionary(actionSchema, 1, 30),
  items: dictionary(itemSchema, 1, 30),
  endings: dictionary(endingSchema, 2, 10),
});

/** A case file as written: fields with a default may be missing. */
export type CaseFile = z.input<typeof caseSchema>;

/**
 * CASE-002: the content of cases/case.schema.json. Draft 7 is the version editors
 * support best; `input` describes the file as written, so defaults stay optional.
 */
export function caseJsonSchema(): string {
  const schema = z.toJSONSchema(caseSchema, { target: 'draft-7', io: 'input' });
  return `${JSON.stringify(schema, null, 2)}\n`;
}
