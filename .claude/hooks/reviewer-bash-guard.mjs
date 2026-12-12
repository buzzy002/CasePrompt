#!/usr/bin/env node
// PreToolUse hook for the spec-reviewer agent (.claude/agents/spec-reviewer.md).
// The agent is read-only: its Bash tool may only run read-only git commands.
// Reads the hook input (JSON) on stdin. Denies anything else with a short reason;
// an allowed command produces no output and goes through the normal permission flow.

const ALLOWED = /^git (diff|log|show|status)(\s|$)/;

// Shell features that could chain, redirect or substitute another command.
const FORBIDDEN = [
  [';', 'command chaining (;)'],
  ['&', 'command chaining or background (&, &&)'],
  ['|', 'pipes (|, ||)'],
  ['>', 'output redirection (>)'],
  ['<', 'input redirection (<)'],
  ['`', 'command substitution (backticks)'],
  ['$(', 'command substitution ($(...))'],
  ['\n', 'multiple lines'],
  ['\r', 'multiple lines'],
];

// git options that write files or run external programs.
const FORBIDDEN_OPTIONS = /(^|\s)--(output|ext-diff)(=|\s|$)/;

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `spec-reviewer is read-only: ${reason}`,
      },
    }),
  );
  process.exit(0);
}

function check(command) {
  if (typeof command !== 'string' || command.trim() === '') {
    return 'empty command';
  }
  const trimmed = command.trim();
  for (const [token, label] of FORBIDDEN) {
    if (trimmed.includes(token)) return `${label} is not allowed`;
  }
  if (!ALLOWED.test(trimmed)) {
    return 'only git diff, git log, git show and git status are allowed';
  }
  if (FORBIDDEN_OPTIONS.test(trimmed)) {
    return '--output and --ext-diff are not allowed';
  }
  return null;
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  input += chunk;
});
process.stdin.on('end', () => {
  let payload;
  try {
    payload = JSON.parse(input);
  } catch {
    deny('could not read the hook input');
  }
  if (payload?.tool_name !== 'Bash') process.exit(0);
  const reason = check(payload?.tool_input?.command);
  if (reason) deny(reason);
  process.exit(0);
});
