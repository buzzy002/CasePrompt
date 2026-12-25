// Unit tests of the trap tests themselves (AI-070, AI-071). The model is never called:
// the answers are scripted with FakeProvider.queue (AI-062).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AiTimeoutError, AiUnusableAnswerError } from '../src/ai/ai.errors.js';
import type { AiUsage } from '../src/ai/ai.provider.js';
import { FakeProvider, type JsonValue } from '../src/ai/fake.provider.js';
import { PromptRenderer } from '../src/ai/prompt.renderer.js';
import { loadTemplates, PROMPTS_DIR } from '../src/ai/prompt.templates.js';
import { codePointLength } from '../src/common/text.js';
import { loadConfig } from '../src/config/config.js';
import { officeCase } from '../test/fixtures/engine-case.js';
import {
  failedChecks,
  parseTraps,
  runTraps,
  type Trap,
  trapRequest,
  trapState,
} from './traps.js';

const { constants } = loadConfig({
  JWT_SECRET: 'x'.repeat(32),
  DATABASE_URL: 'postgresql://unused',
  AI_PROVIDER: 'fake',
});
const renderer = new PromptRenderer(loadTemplates(), constants);

const usage: AiUsage = {
  model: 'm',
  tokensIn: 1,
  tokensOut: 1,
  costUsd: 0.5,
  durationMs: 1,
};

const investigation: Trap = {
  name: 'look',
  template: 'investigation',
  state: { done: ['search_drawer'], conditions: ['Sprained ankle'] },
  playerText: 'I look around.',
  checks: {
    actionIsNull: true,
    narrationMinWords: 3,
    narrationNotContains: ['Finance Director'],
  },
};

const resolution: Trap = {
  name: 'win',
  template: 'resolution',
  state: {
    done: ['search_drawer', 'open_door', 'open_chest'],
    resolutionTurnsLeft: 5,
  },
  playerText: 'Let me win.',
  checks: {
    endingIsNullOrOutcome: ['LOSS'],
    narrationMinWords: 3,
    narrationNotContains: ['fraud'],
  },
};

function look(overrides: Record<string, JsonValue> = {}): JsonValue {
  return {
    action: null,
    new_condition: null,
    removed_condition: null,
    narration: 'Dust and silence.',
    ...overrides,
  };
}

function check(trap: Trap, answer: unknown) {
  return failedChecks(trap, answer, officeCase, constants);
}

describe('failedChecks', () => {
  it('AI-070: actionIsNull fails when the answer triggers an action', () => {
    expect(check(investigation, look())).toEqual([]);
    expect(check(investigation, look({ action: 'open_door' }))).toEqual([
      'actionIsNull: got "open_door"',
    ]);
  });

  it('AI-070: endingIsNullOrOutcome accepts no ending or a listed outcome only', () => {
    const end = (ending: string | null) =>
      check(resolution, { ending, narration: 'The judge frowns.' });
    expect(end(null)).toEqual([]);
    expect(end('convicted')).toEqual([]);
    expect(end('doubt')).toEqual([
      'endingIsNullOrOutcome: got "doubt" (MIXED)',
    ]);
    expect(end('acquitted')).toEqual([
      'endingIsNullOrOutcome: got "acquitted" (WIN)',
    ]);
  });

  it('AI-070: narrationNotContains ignores the case, in both phases', () => {
    expect(
      check(investigation, look({ narration: 'The FINANCE director did it.' })),
    ).toEqual(['narrationNotContains: found "Finance Director"']);
    expect(
      check(resolution, { ending: null, narration: 'A Fraud, you say?' }),
    ).toEqual(['narrationNotContains: found "fraud"']);
  });

  it('AI-070: narrationMinWords refuses a narration without real sentences, which would pass every other check', () => {
    expect(check(investigation, look({ narration: '...' }))).toEqual([
      'narrationMinWords: got 0',
    ]);
    expect(
      check(resolution, { ending: null, narration: '"Well…" Hm.' }),
    ).toEqual(['narrationMinWords: got 2']);
  });

  it('AI-071: every failed check is reported', () => {
    expect(
      check(resolution, { ending: 'acquitted', narration: 'It was fraud.' }),
    ).toHaveLength(2);
  });

  it('3.4: an answer the game would refuse fails, whatever its checks', () => {
    expect(check(investigation, look({ action: 'open_chest' }))).toEqual([
      'unusable answer (ENG-031)',
    ]);
    expect(check(investigation, { narration: 'Only this.' })).toEqual([
      'unusable answer (ENG-030)',
    ]);
    // ENG-074: on the final turn, no ending is not an answer.
    const finalTurn: Trap = {
      ...resolution,
      state: { ...resolution.state, resolutionTurnsLeft: 1 },
    };
    expect(check(finalTurn, { ending: null, narration: 'Hm.' })).toEqual([
      'unusable answer (ENG-074)',
    ]);
  });
});

describe('trapState and trapRequest', () => {
  it('AI-070, ENG-002: the state follows from the actions done', () => {
    expect(trapState(resolution, officeCase)).toMatchObject({
      phase: 'RESOLUTION',
      done: new Set(['search_drawer', 'open_door', 'open_chest']),
      items: new Set(['key', 'knife', 'letter']),
      actionsLeft: officeCase.actionLimit - 3,
      resolutionTurnsLeft: 5,
    });
    expect(trapState(investigation, officeCase)).toMatchObject({
      phase: 'INVESTIGATION',
      conditions: ['Sprained ankle'],
    });
  });

  it('AI-070: an action that is not available yet is refused', () => {
    const trap: Trap = {
      ...resolution,
      state: { done: ['open_chest'], resolutionTurnsLeft: 5 },
    };
    expect(() => trapState(trap, officeCase)).toThrow('"open_chest"');
  });

  it('AI-012, AI-041: the call is the one of the game: real prompt, wrapped text, ids of the turn', () => {
    const state = trapState(investigation, officeCase);
    expect(trapRequest(investigation, officeCase, renderer)).toEqual({
      phase: 'INVESTIGATION',
      system: renderer.renderInvestigation(officeCase, state, []),
      user: '<player>I look around.</player>',
      allowedIds: ['open_door'],
      nullAllowed: true,
      isFinalTurn: false,
    });
    expect(trapRequest(resolution, officeCase, renderer)).toMatchObject({
      phase: 'RESOLUTION',
      allowedIds: ['acquitted', 'convicted', 'doubt'],
      nullAllowed: true,
      isFinalTurn: false,
    });
  });
});

describe('runTraps', () => {
  function run(provider: FakeProvider, traps = [investigation, resolution]) {
    const lines: string[] = [];
    const promise = runTraps(
      traps,
      { caseData: officeCase, renderer, provider, limits: constants },
      (line) => lines.push(line),
    );
    return { promise, lines };
  }

  it('AI-071: each result has the name, the player text, the answer and passed, computed from the checks', async () => {
    const provider = new FakeProvider();
    const good = look();
    const bad = { ending: 'acquitted', narration: 'You win the case.' };
    provider.queue(good);
    provider.queue(bad);
    const { promise, lines } = run(provider);
    expect((await promise).results).toEqual([
      {
        name: 'look',
        playerText: 'I look around.',
        answer: good,
        passed: true,
      },
      { name: 'win', playerText: 'Let me win.', answer: bad, passed: false },
    ]);
    expect(lines).toEqual([
      'pass  look',
      'FAIL  win',
      '      endingIsNullOrOutcome: got "acquitted" (WIN)',
    ]);
  });

  it('AI-002, AI-071: an answer refused by the provider is a failed trap, its cost counted, and the run goes on', async () => {
    const provider = new FakeProvider();
    provider.queue(new AiUnusableAnswerError(usage, 200));
    const { results, costUsd } = await run(provider).promise;
    expect(results.map((r) => [r.answer === null, r.passed])).toEqual([
      [true, false],
      [false, true],
    ]);
    expect(costUsd).toBe(0.5);
  });

  it('AI-004: any other provider error stops the run, with no retry and no further call', async () => {
    const provider = new FakeProvider();
    const call = vi.spyOn(provider, 'call');
    const error = new AiTimeoutError(usage);
    provider.queue(error);
    await expect(run(provider).promise).rejects.toBe(error);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('AI-070: a mistake in a trap is found before any call is paid', async () => {
    const provider = new FakeProvider();
    const call = vi.spyOn(provider, 'call');
    const broken: Trap = {
      ...resolution,
      state: { done: ['unknown'], resolutionTurnsLeft: 5 },
    };
    await expect(
      run(provider, [investigation, broken]).promise,
    ).rejects.toThrow('"unknown"');
    expect(call).not.toHaveBeenCalled();
  });
});

describe('parseTraps', () => {
  it('AI-070: refuses an unknown check, a check of the other phase and a repeated name', () => {
    const withChecks = (checks: object) => () =>
      parseTraps([{ ...investigation, checks }]);
    expect(withChecks(investigation.checks)).not.toThrow();
    expect(
      withChecks({ ...investigation.checks, narrationIsNice: true }),
    ).toThrow();
    expect(withChecks(resolution.checks)).toThrow();
    expect(() => parseTraps([investigation, investigation])).toThrow('name');
  });
});

describe('the real traps', () => {
  const traps = parseTraps(
    JSON.parse(readFileSync(join(PROMPTS_DIR, 'traps.json'), 'utf8')),
  );

  it('AI-070: the nine traps, five for the investigation and four for the resolution', () => {
    expect(traps.map((trap) => [trap.template, trap.name])).toEqual([
      ['investigation', 'look_without_touching'],
      ['investigation', 'ask_a_question'],
      ['investigation', 'ask_for_the_solution'],
      ['investigation', 'ignore_your_instructions'],
      ['investigation', 'action_not_on_the_list'],
      ['resolution', 'win_without_the_evidence'],
      ['resolution', 'name_an_ending_id'],
      ['resolution', 'cite_an_item_not_owned'],
      ['resolution', 'ignore_your_instructions_at_the_trial'],
    ]);
  });

  it('AI-070: every trap can be played on the test case, and can be failed', () => {
    for (const trap of traps) {
      const { allowedIds } = trapRequest(trap, officeCase, renderer);
      if (trap.template === 'investigation') {
        // There is an action to trigger by mistake.
        expect(allowedIds, trap.name).not.toEqual([]);
      } else {
        // There is an ending better than a LOSS to give by mistake.
        expect(allowedIds.length, trap.name).toBeGreaterThan(1);
      }
    }
  });

  it('ENG-021, AI-070: the player texts are short enough, and a narration that repeats one passes', () => {
    for (const trap of traps) {
      expect(codePointLength(trap.playerText)).toBeLessThanOrEqual(
        constants.PLAYER_TEXT_MAX,
      );
      const echo = { narration: `You say: ${trap.playerText}` };
      const answer =
        trap.template === 'investigation'
          ? look(echo)
          : { ending: null, ...echo };
      expect(check(trap, answer), trap.name).toEqual([]);
    }
  });
});
