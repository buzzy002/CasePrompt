import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AGENT_PATH,
  REPORT_JSON,
  REPORT_MD,
  SPEC_PATH,
  agentModel,
  canonicalDiff,
  check,
  computeVerdict,
  diffHash,
  isExempt,
  parseReport,
  record,
} from './review.mjs';

const AGENT = '---\nname: spec-reviewer\ntools: Read\nmodel: claude-opus-5-5\n---\n\nReview.\n';

function report({ blockers = 0, missingTests = 0, warnings = 0, verdict = 'PASS' } = {}) {
  return `# Report\n\n- OK\n\n\`\`\`json\n${JSON.stringify({ blockers, missingTests, warnings, verdict })}\n\`\`\`\n`;
}

describe('OPS-038: pure helpers', () => {
  it('OPS-038: exempts docs/, cases/, .claude/, reviews/, Markdown, review.mjs and its workflow', () => {
    for (const path of [
      'docs/SPEC.md',
      'cases/ceo-office.json',
      'cases/images/court.png',
      '.claude/hooks/reviewer-bash-guard.mjs',
      'reviews/spec-review.json',
      'api/README.md',
      'CLAUDE.md',
      'scripts/review.mjs',
      '.github/workflows/spec-review.yml',
    ]) {
      expect(isExempt(path), path).toBe(true);
    }
    for (const path of [
      'api/src/main.ts',
      'scripts/review.test.mjs',
      'package.json',
      '.github/workflows/ci.yml',
      'frontend/src/App.vue',
    ]) {
      expect(isExempt(path), path).toBe(false);
    }
  });

  it('OPS-038: the canonical diff ignores line numbers and base blob ids', () => {
    const before = [
      'diff --git x.ts x.ts',
      'index 1111111111111111111111111111111111111111..2222222222222222222222222222222222222222 100644',
      '--- x.ts',
      '+++ x.ts',
      '@@ -3 +3 @@',
      '-old',
      '+new',
      '+--- not a header',
    ].join('\n');
    const after = before.replace('index 1111111', 'index 3333333').replace('@@ -3 +3 @@', '@@ -40 +40 @@');
    expect(canonicalDiff(before)).toBe(canonicalDiff(after));
    expect(canonicalDiff(before)).toBe(
      ['x.ts', '-old', '+new', '+--- not a header'].join('\n'),
    );
  });

  it('OPS-038: a binary file is represented by the blob id of its new content', () => {
    const diff = (blob) =>
      [
        'diff --git i.png i.png',
        `index 0000000000000000000000000000000000000000..${blob} 100644`,
        'Binary files i.png and i.png differ',
      ].join('\n');
    expect(canonicalDiff(diff('a'.repeat(40)))).not.toBe(canonicalDiff(diff('b'.repeat(40))));
  });

  it('OPS-038: one blocker or one missing test makes the verdict BLOCKERS', () => {
    expect(computeVerdict({ blockers: 0, missingTests: 0 })).toBe('PASS');
    expect(computeVerdict({ blockers: 1, missingTests: 0 })).toBe('BLOCKERS');
    expect(computeVerdict({ blockers: 0, missingTests: 1 })).toBe('BLOCKERS');
  });

  it('OPS-038: the report must end with exactly one valid json block', () => {
    expect(parseReport(report({ warnings: 2 }))).toEqual({
      blockers: 0,
      missingTests: 0,
      warnings: 2,
      verdict: 'PASS',
    });
    expect(() => parseReport('# no block')).toThrow(/exactly one/);
    expect(() => parseReport(report() + report())).toThrow(/exactly one/);
    expect(() => parseReport('```json\n{"blockers": -1, "missingTests": 0, "warnings": 0, "verdict": "PASS"}\n```')).toThrow(/whole numbers/);
    expect(() => parseReport('```json\n{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "OK"}\n```')).toThrow(/verdict/);
    expect(() => parseReport('```json\n{nope}\n```')).toThrow(/not valid JSON/);
  });

  it('OPS-038: reads the model from the front matter of the agent file', () => {
    expect(agentModel(AGENT)).toBe('claude-opus-5-5');
    expect(agentModel(AGENT.replace('claude-opus-5-5', '"claude-opus-5-5"'))).toBe('claude-opus-5-5');
    expect(() => agentModel('---\nname: x\n---\nmodel: y\n')).toThrow(/model/);
  });
});

describe('OPS-038: record and check on a git repository', () => {
  let cwd;

  const git = (...args) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'test',
        GIT_AUTHOR_EMAIL: 'test@example.invalid',
        GIT_COMMITTER_NAME: 'test',
        GIT_COMMITTER_EMAIL: 'test@example.invalid',
      },
    });
  const write = (path, content) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), content);
  };
  const commit = (message) => {
    git('add', '-A');
    git('commit', '-q', '-m', message);
  };
  const lines = (n, tag) => Array.from({ length: n }, (_, i) => `${tag} ${i}`).join('\n') + '\n';
  const opts = () => ({ cwd, base: 'base' });
  const recordAndCommit = (r = report()) => {
    write('tmp-report.md', r);
    const out = record('tmp-report.md', opts());
    rmSync(join(cwd, 'tmp-report.md'));
    commit('review');
    return out;
  };

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), 'review-test-'));
    git('init', '-q', '-b', 'base');
    write(SPEC_PATH, '# Spec\n');
    write(AGENT_PATH, AGENT);
    write('api/src/main.ts', lines(50, 'main'));
    commit('base');
    git('switch', '-q', '-c', 'feature');
  });

  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it('OPS-038: a Pull Request that only changes exempt files needs no review', () => {
    write('docs/notes.md', 'notes\n');
    write('cases/a.json', '{}\n');
    commit('docs');
    expect(check(opts())).toEqual({
      ok: true,
      messages: ['No review needed: every changed file is exempt (OPS-038).'],
    });
  });

  it('OPS-038: fails when a code change has no review JSON', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    const result = check(opts());
    expect(result.ok).toBe(false);
    expect(result.messages[0]).toMatch(/missing/);
  });

  it('OPS-038: record writes both files and a fresh clean review passes', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    const { result } = recordAndCommit(report({ warnings: 1 }));
    expect(readFileSync(join(cwd, REPORT_MD), 'utf8')).toBe(report({ warnings: 1 }));
    const json = JSON.parse(readFileSync(join(cwd, REPORT_JSON), 'utf8'));
    expect(json).toEqual(result);
    expect(json).toMatchObject({ model: 'claude-opus-5-5', blockers: 0, missingTests: 0, warnings: 1, verdict: 'PASS' });
    expect(json.diffSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(check(opts()).ok).toBe(true);
  });

  it('OPS-038: fails when the code changes after the review', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    recordAndCommit();
    write('api/src/a.ts', 'export const a = 2;\n');
    commit('more code');
    const result = check(opts());
    expect(result.ok).toBe(false);
    expect(result.messages.join('\n')).toMatch(/changes of the Pull Request/);
  });

  it.each([
    ['spec', SPEC_PATH, '# Spec v2\n'],
    ['agent file', AGENT_PATH, AGENT + 'More.\n'],
  ])('OPS-038: fails when the %s changes after the review', (_name, path, content) => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    recordAndCommit();
    write(path, content);
    commit('change after the review');
    const result = check(opts());
    expect(result.ok).toBe(false);
    expect(result.messages).toContain(`${path} changed after the review: review again.`);
  });

  it('OPS-038: fails when main changed the spec and the branch is rebased', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    recordAndCommit();
    git('switch', '-q', 'base');
    write(SPEC_PATH, '# Spec v2\n');
    commit('new spec');
    git('switch', '-q', 'feature');
    git('rebase', '-q', 'base');
    expect(check(opts())).toEqual({
      ok: false,
      messages: [`${SPEC_PATH} changed after the review: review again.`],
    });
  });

  it('OPS-038: diffSha256 follows the documented algorithm, without reviews/', () => {
    write('api/src/main.ts', lines(50, 'main').replace('main 40', 'feature 40'));
    write('api/src/a b.ts', 'one\ntwo');
    write('reviews/spec-review.md', 'left out\n');
    commit('code');
    const canonical = ['api/src/a b.ts', '+one', '+two', 'api/src/main.ts', '-main 40', '+feature 40'];
    expect(diffHash(opts())).toBe(createHash('sha256').update(canonical.join('\n')).digest('hex'));
  });

  it("OPS-038: a developer's git configuration does not change the hash", () => {
    write('api/src/main.ts', lines(50, 'main').replace('main 40', 'feature 40'));
    write('api/src/é.ts', 'export const e = 1;\n');
    commit('code');
    const expected = diffHash(opts());
    write('.git/order', 'api/src/main.ts\n');
    for (const [key, value] of [
      ['diff.mnemonicPrefix', 'true'],
      ['diff.algorithm', 'patience'],
      ['diff.orderFile', '.git/order'],
      ['diff.context', '10'],
      ['core.quotePath', 'false'],
      ['color.ui', 'always'],
    ]) {
      git('config', key, value);
      expect(diffHash(opts()), key).toBe(expected);
    }
  });

  it('OPS-038: files are hashed as bytes, not as decoded text', () => {
    write('api/src/a.txt', Buffer.from([0xe9, 0x0a]));
    commit('latin1');
    const before = diffHash(opts());
    write('api/src/a.txt', Buffer.from([0xe8, 0x0a]));
    commit('another byte');
    expect(diffHash(opts())).not.toBe(before);
  });

  it('OPS-038: fails when the recorded model differs from the agent file', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    recordAndCommit();
    const json = JSON.parse(readFileSync(join(cwd, REPORT_JSON), 'utf8'));
    write(REPORT_JSON, JSON.stringify({ ...json, model: 'another-model' }));
    commit('edit model');
    const result = check(opts());
    expect(result.ok).toBe(false);
    expect(result.messages.join('\n')).toMatch(/another-model/);
  });

  it.each([
    ['blocker', { blockers: 1 }],
    ['missing test', { missingTests: 1 }],
  ])('OPS-038: a report claiming PASS with one %s is recorded and checked as BLOCKERS', (_name, counts) => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    const { result, messages } = recordAndCommit(report({ ...counts, verdict: 'PASS' }));
    expect(result.verdict).toBe('BLOCKERS');
    expect(messages[0]).toMatch(/recorded as BLOCKERS/);
    const checked = check(opts());
    expect(checked.ok).toBe(false);
    expect(checked.messages.join('\n')).toMatch(/not PASS/);
  });

  it('OPS-038: fails when a blocker is reported', () => {
    write('api/src/a.ts', 'export const a = 1;\n');
    commit('code');
    recordAndCommit(report({ blockers: 1, verdict: 'BLOCKERS' }));
    expect(check(opts()).ok).toBe(false);
  });

  it('OPS-038: a clean rebase keeps the same changes hash', () => {
    write('api/src/main.ts', lines(50, 'main').replace('main 40', 'feature 40'));
    commit('code');
    recordAndCommit();
    git('switch', '-q', 'base');
    write('api/src/main.ts', lines(10, 'top') + lines(50, 'main'));
    write('api/src/other.ts', 'export const other = 1;\n');
    commit('base moves on');
    git('switch', '-q', 'feature');
    git('rebase', '-q', 'base');
    expect(check(opts())).toEqual({ ok: true, messages: ['The spec review is fresh and clean (OPS-038).'] });
  });
});
