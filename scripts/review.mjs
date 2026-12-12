#!/usr/bin/env node
// Spec review record and check (OPS-038).
//
//   node scripts/review.mjs record <report>   writes reviews/spec-review.md and .json
//   node scripts/review.mjs check             CI: fails unless the committed review is fresh and clean
//
// The base the Pull Request is compared with is REVIEW_BASE (default origin/main).
// Only Node built-ins are used, so CI needs no npm install.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SPEC_PATH = 'docs/SPEC.md';
export const AGENT_PATH = '.claude/agents/spec-reviewer.md';
export const REVIEW_DIR = 'reviews';
export const REPORT_MD = `${REVIEW_DIR}/spec-review.md`;
export const REPORT_JSON = `${REVIEW_DIR}/spec-review.json`;
export const DEFAULT_BASE = 'origin/main';

const EXEMPT_DIRS = ['docs/', 'cases/', '.claude/', 'reviews/'];
const EXEMPT_FILES = ['scripts/review.mjs', '.github/workflows/spec-review.yml'];

/** OPS-038: files whose changes need no spec review. */
export function isExempt(path) {
  return (
    EXEMPT_DIRS.some((dir) => path.startsWith(dir)) ||
    EXEMPT_FILES.includes(path) ||
    path.toLowerCase().endsWith('.md')
  );
}

/**
 * OPS-038: the canonical form of the changes, so that a clean rebase keeps the same hash.
 * Keeps the file paths and the added and removed lines; drops context, hunk headers
 * (line numbers), index and mode lines (base blob ids). A binary file is represented by
 * the blob id of its new content. Expects `git diff --full-index -U0` output.
 */
export function canonicalDiff(diffText) {
  const out = [];
  let inHunk = false;
  let newBlob = null;
  for (const line of diffText.split('\n')) {
    if (line.startsWith('diff --git ')) {
      inHunk = false;
      newBlob = null;
      out.push(line);
    } else if (line.startsWith('@@')) {
      inHunk = true;
    } else if (inHunk) {
      if (line.startsWith('+') || line.startsWith('-') || line.startsWith('\\')) out.push(line);
    } else if (line.startsWith('index ')) {
      newBlob = line.split(' ')[1].split('..')[1];
    } else if (line.startsWith('Binary files ')) {
      out.push(`Binary ${newBlob}`);
    }
  }
  return out.join('\n');
}

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function range(base) {
  if (typeof base !== 'string' || base === '' || base.startsWith('-')) {
    throw new Error(`invalid base "${base}"`);
  }
  return `${base}...HEAD`;
}

/** OPS-038: SHA-256 of the changes of the Pull Request, leaving out reviews/. */
export function diffHash({ cwd, base }) {
  const diff = git(
    [
      'diff',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--no-renames',
      '--full-index',
      '-U0',
      range(base),
      '--',
      '.',
      `:(exclude)${REVIEW_DIR}/`,
    ],
    cwd,
  );
  return sha256(canonicalDiff(diff));
}

export function changedFiles({ cwd, base }) {
  return git(['diff', '--no-renames', '--name-only', '-z', range(base)], cwd)
    .split('\0')
    .filter((path) => path !== '');
}

function fileHash(cwd, path) {
  return sha256(readFileSync(join(cwd, path)));
}

/** The `model:` line of the agent file's front matter. */
export function agentModel(agentText) {
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(agentText);
  const line = frontMatter && /^model:[ \t]*(.+?)[ \t]*$/m.exec(frontMatter[1]);
  if (!line) throw new Error(`no "model:" line in the front matter of ${AGENT_PATH}`);
  return line[1].replace(/^(['"])(.*)\1$/, '$2');
}

function isCount(value) {
  return Number.isInteger(value) && value >= 0;
}

/** Reads the counts from the report's single fenced json block. */
export function parseReport(text) {
  const blocks = [...text.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)\r?\n```/gm)];
  if (blocks.length !== 1) {
    throw new Error(`the report must contain exactly one fenced json block, found ${blocks.length}`);
  }
  let data;
  try {
    data = JSON.parse(blocks[0][1]);
  } catch {
    throw new Error('the json block of the report is not valid JSON');
  }
  const { blockers, missingTests, warnings, verdict } = data ?? {};
  if (![blockers, missingTests, warnings].every(isCount)) {
    throw new Error('blockers, missingTests and warnings must be whole numbers ≥ 0');
  }
  if (verdict !== 'PASS' && verdict !== 'BLOCKERS') {
    throw new Error('verdict must be "PASS" or "BLOCKERS"');
  }
  return { blockers, missingTests, warnings, verdict };
}

/** OPS-038: one blocker or one missing test makes it BLOCKERS, whatever the agent wrote. */
export function computeVerdict({ blockers, missingTests }) {
  return blockers + missingTests > 0 ? 'BLOCKERS' : 'PASS';
}

/** Writes reviews/spec-review.md and reviews/spec-review.json. */
export function record(reportPath, { cwd = process.cwd(), base = DEFAULT_BASE, now = new Date() } = {}) {
  const report = readFileSync(resolve(cwd, reportPath), 'utf8');
  const counts = parseReport(report);
  const verdict = computeVerdict(counts);
  const messages = [];
  if (verdict !== counts.verdict) {
    messages.push(`The report says ${counts.verdict}; recorded as ${verdict} from its counts.`);
  }
  const result = {
    model: agentModel(readFileSync(join(cwd, AGENT_PATH), 'utf8')),
    date: now.toISOString(),
    changesSha256: diffHash({ cwd, base }),
    specSha256: fileHash(cwd, SPEC_PATH),
    agentSha256: fileHash(cwd, AGENT_PATH),
    blockers: counts.blockers,
    missingTests: counts.missingTests,
    warnings: counts.warnings,
    verdict,
  };
  mkdirSync(join(cwd, REVIEW_DIR), { recursive: true });
  writeFileSync(join(cwd, REPORT_MD), report);
  writeFileSync(join(cwd, REPORT_JSON), `${JSON.stringify(result, null, 2)}\n`);
  messages.push(`Recorded ${REPORT_MD} and ${REPORT_JSON}: ${verdict}.`);
  return { result, messages };
}

/** CI check. Returns { ok, messages }. */
export function check({ cwd = process.cwd(), base = DEFAULT_BASE } = {}) {
  const files = changedFiles({ cwd, base });
  if (files.every(isExempt)) {
    return { ok: true, messages: ['No review needed: every changed file is exempt (OPS-038).'] };
  }
  if (!existsSync(join(cwd, REPORT_JSON))) {
    return { ok: false, messages: [`${REPORT_JSON} is missing: run the spec-reviewer agent, then record its report.`] };
  }
  let review;
  try {
    review = JSON.parse(readFileSync(join(cwd, REPORT_JSON), 'utf8'));
  } catch {
    return { ok: false, messages: [`${REPORT_JSON} is not valid JSON.`] };
  }
  const errors = [];
  if (review.changesSha256 !== diffHash({ cwd, base })) {
    errors.push('The changes of the Pull Request differ from the reviewed ones: review again.');
  }
  if (review.specSha256 !== fileHash(cwd, SPEC_PATH)) {
    errors.push(`${SPEC_PATH} changed after the review: review again.`);
  }
  if (review.agentSha256 !== fileHash(cwd, AGENT_PATH)) {
    errors.push(`${AGENT_PATH} changed after the review: review again.`);
  }
  const model = agentModel(readFileSync(join(cwd, AGENT_PATH), 'utf8'));
  if (review.model !== model) {
    errors.push(`The review was made with model "${review.model}", the agent file says "${model}".`);
  }
  const counted = [review.blockers, review.missingTests, review.warnings].every(isCount);
  if (!counted) {
    errors.push('The counts of the review are not whole numbers ≥ 0.');
  } else if (review.verdict !== 'PASS' || computeVerdict(review) !== 'PASS') {
    errors.push(
      `The verdict is not PASS: ${review.blockers} blocker(s), ${review.missingTests} missing test(s).`,
    );
  }
  if (errors.length > 0) return { ok: false, messages: errors };
  return { ok: true, messages: ['The spec review is fresh and clean (OPS-038).'] };
}

function main(argv) {
  const [command, reportPath] = argv;
  const base = process.env.REVIEW_BASE || DEFAULT_BASE;
  if (command === 'record' && reportPath) {
    const { messages } = record(reportPath, { base });
    messages.forEach((m) => console.log(m));
    return 0;
  }
  if (command === 'check') {
    const { ok, messages } = check({ base });
    messages.forEach((m) => (ok ? console.log(m) : console.error(m)));
    return ok ? 0 : 1;
  }
  console.error('Usage: node scripts/review.mjs record <report> | check');
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
