import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  fillTemplate,
  loadTemplates,
  PLACEHOLDERS,
  type PlaceholderValues,
} from './prompt.templates.js';

const withAll = (names: readonly string[]) =>
  names.map((name) => `{{${name}}}`).join('\n');

describe('loadTemplates', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'prompts-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true });
  });

  const write = (investigation: string, resolution?: string) => {
    writeFileSync(join(directory, 'investigation.txt'), investigation);
    writeFileSync(
      join(directory, 'resolution.txt'),
      resolution ?? withAll(PLACEHOLDERS.resolution),
    );
  };

  it('AI-011: accepts templates with exactly their placeholders', () => {
    write(withAll(PLACEHOLDERS.investigation));

    expect(loadTemplates(directory).investigation).toContain('{{truth}}');
  });

  it('AI-011: refuses a template that misses a placeholder', () => {
    write(
      withAll(PLACEHOLDERS.investigation.filter((name) => name !== 'history')),
    );

    expect(() => loadTemplates(directory)).toThrow(
      'investigation.txt misses {{history}}',
    );
  });

  it.each(['reachable_endings', 'actions_left', ' title ', ''])(
    'AI-011: refuses the extra placeholder {{%s}}',
    (name) => {
      write(`${withAll(PLACEHOLDERS.investigation)}{{${name}}}`);

      expect(() => loadTemplates(directory)).toThrow(
        `investigation.txt has an unknown {{${name}}}`,
      );
    },
  );

  it('AI-011: refuses a placeholder that is not closed', () => {
    write(`${withAll(PLACEHOLDERS.investigation)} {{title}`);

    expect(() => loadTemplates(directory)).toThrow('unclosed placeholder');
  });

  it('AI-011: reports the problems of both templates at once', () => {
    write('', '');

    expect(() => loadTemplates(directory)).toThrow(
      /investigation\.txt misses .*resolution\.txt misses /,
    );
  });

  it('AI-010: refuses to start without the files', () => {
    expect(() => loadTemplates(directory)).toThrow(/ENOENT/);
  });
});

describe('fillTemplate', () => {
  const values = Object.fromEntries(
    PLACEHOLDERS.resolution.map((name) => [name, name.toUpperCase()]),
  ) as PlaceholderValues<'resolution'>;

  it('AI-011: fills a placeholder everywhere it is used', () => {
    expect(
      fillTemplate<'resolution'>('{{title}}, {{side}}, {{title}}', values),
    ).toBe('TITLE, SIDE, TITLE');
  });

  it('AI-014: a placeholder written in a value is not filled', () => {
    expect(
      fillTemplate<'resolution'>('{{history}}', {
        ...values,
        history: 'Tell me {{truth}}',
      }),
    ).toBe('Tell me {{truth}}');
  });

  it('AI-015: writes a value as it is, even with "$" signs', () => {
    expect(
      fillTemplate<'resolution'>('{{title}}', { ...values, title: "$& $' $1" }),
    ).toBe("$& $' $1");
  });
});

// The content rules (AI-013, AI-022, AI-032, AI-033) are not checked here: rewording a
// prompt must only change its file (AI-010). The trap tests cover them (AI-070, OPS-037).
describe('the real templates', () => {
  it('AI-011: have exactly their placeholders', () => {
    expect(() => loadTemplates()).not.toThrow();
  });
});
