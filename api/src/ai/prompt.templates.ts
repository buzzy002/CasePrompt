import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** AI-011: the placeholders of each template. All of them are required, no other is allowed. */
export const PLACEHOLDERS = {
  investigation: [
    'title',
    'side',
    'intro',
    'truth',
    'ai_guidance',
    'scene_description',
    'scene_details',
    'conditions',
    'items_owned',
    'available_actions',
    'done_actions',
    'history',
    'narration_max',
    'condition_max_length',
    'condition_max_count',
  ],
  resolution: [
    'title',
    'side',
    'intro',
    'truth',
    'ai_guidance',
    'character',
    'tone',
    'items_owned',
    'evidence_found',
    'evidence_total',
    'reachable_endings',
    'is_final_turn',
    'history',
    'narration_max',
  ],
} as const;

export type TemplateName = keyof typeof PLACEHOLDERS;

/** One text per placeholder: forgetting one does not compile. */
export type PlaceholderValues<T extends TemplateName> = Record<
  (typeof PLACEHOLDERS)[T][number],
  string
>;

export type Templates = Readonly<Record<TemplateName, string>>;

/** api/prompts, seen from src/ai as well as from dist/ai (AI-010). */
export const PROMPTS_DIR = join(import.meta.dirname, '../../prompts');

/**
 * AI-011: reads both templates and checks their placeholders. Throws with every problem
 * found, so the API refuses to start.
 */
export function loadTemplates(directory = PROMPTS_DIR): Templates {
  const templates: Templates = {
    investigation: readTemplate(directory, 'investigation'),
    resolution: readTemplate(directory, 'resolution'),
  };
  const problems = [
    ...templateProblems('investigation', templates.investigation),
    ...templateProblems('resolution', templates.resolution),
  ];
  if (problems.length > 0) {
    throw new Error(`Invalid prompt templates: ${problems.join('; ')}.`);
  }
  return templates;
}

/**
 * Replaces every placeholder in one pass, so a `{{truth}}` typed by the player or written
 * in a case text is never filled in turn. The values go through a function because
 * `replace` gives a special meaning to `$&` in a string.
 */
export function fillTemplate<T extends TemplateName>(
  template: string,
  values: PlaceholderValues<T>,
): string {
  const byName = new Map<string, string>(Object.entries(values));
  return template.replace(
    /\{\{(\w+)\}\}/g,
    (placeholder, name: string) => byName.get(name) ?? placeholder,
  );
}

function readTemplate(directory: string, name: TemplateName): string {
  return readFileSync(join(directory, `${name}.txt`), 'utf8');
}

function templateProblems(name: TemplateName, template: string): string[] {
  const expected: readonly string[] = PLACEHOLDERS[name];
  // Anything between double braces, so that `{{ title }}` is reported and not ignored.
  const used = new Set(
    [...template.matchAll(/\{\{(.*?)\}\}/gs)].map((match) => match[1]),
  );
  const withoutPlaceholders = template.replace(/\{\{.*?\}\}/gs, '');
  return [
    ...expected
      .filter((placeholder) => !used.has(placeholder))
      .map((placeholder) => `${name}.txt misses {{${placeholder}}}`),
    ...[...used]
      .filter((placeholder) => !expected.includes(placeholder))
      .map((placeholder) => `${name}.txt has an unknown {{${placeholder}}}`),
    ...(/\{\{|\}\}/.test(withoutPlaceholders)
      ? [`${name}.txt has an unclosed placeholder`]
      : []),
  ];
}
