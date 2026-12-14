import { testLimits } from '../../test/fixtures/engine-case.js';
import {
  validateInvestigationAnswer,
  validateResolutionAnswer,
} from './validate-answer.js';

// One code point, but two UTF-16 units (section 0).
const EMOJI = '🔑';

describe('validateInvestigationAnswer', () => {
  const ANSWER = {
    action: null,
    new_condition: null,
    removed_condition: null,
    narration: 'You look around.',
  };
  const validate = (overrides: object, conditions: string[] = []) =>
    validateInvestigationAnswer(
      { ...ANSWER, ...overrides },
      { available: ['search', 'open'], conditions, limits: testLimits },
    );
  const refused = (rule: string) => ({ ok: false, rule });

  it('accepts a narration alone', () => {
    expect(validate({})).toEqual({ ok: true, value: ANSWER });
  });

  it('section 0: returns the texts trimmed', () => {
    expect(
      validate(
        {
          action: 'open',
          new_condition: ' limping ',
          removed_condition: ' tired\n',
          narration: '  The door opens. ',
        },
        ['tired'],
      ),
    ).toEqual({
      ok: true,
      value: {
        action: 'open',
        new_condition: 'limping',
        removed_condition: 'tired',
        narration: 'The door opens.',
      },
    });
  });

  it.each([
    ['not an object', 'You look around.'],
    ['null', null],
    ['a list', [ANSWER]],
    ['a missing key', { action: null, narration: 'Hello.' }],
    ['an unknown key', { ...ANSWER, items: ['letter'] }],
    ['a wrong type', { ...ANSWER, action: 3 }],
    ['a null narration', { ...ANSWER, narration: null }],
  ])('ENG-030: refuses %s', (_name, answer) => {
    expect(
      validateInvestigationAnswer(answer, {
        available: [],
        conditions: [],
        limits: testLimits,
      }),
    ).toEqual(refused('ENG-030'));
  });

  it('ENG-031: accepts an available action', () => {
    expect(validate({ action: 'search' }).ok).toBe(true);
  });

  it.each(['open_chest', '', 'SEARCH', ' search'])(
    'ENG-031: refuses the action %j, which was not sent in this turn',
    (action) => {
      expect(validate({ action })).toEqual(refused('ENG-031'));
    },
  );

  it('ENG-026, ENG-031: with no available action, only null is accepted', () => {
    const turn = { available: [], conditions: [], limits: testLimits };

    expect(validateInvestigationAnswer(ANSWER, turn).ok).toBe(true);
    expect(
      validateInvestigationAnswer({ ...ANSWER, action: 'search' }, turn),
    ).toEqual(refused('ENG-031'));
  });

  it.each(['wet', 'Tired', ''])(
    'ENG-032: refuses to remove %j, which is not a current condition',
    (removed_condition) => {
      expect(validate({ removed_condition }, ['tired'])).toEqual(
        refused('ENG-032'),
      );
    },
  );

  it.each(['', '   ', 'x'.repeat(13)])(
    'ENG-033: refuses the new condition %j, blank or too long',
    (new_condition) => {
      expect(validate({ new_condition })).toEqual(refused('ENG-033'));
    },
  );

  it('ENG-033: counts the length in code points, after trimming', () => {
    expect(validate({ new_condition: ` ${EMOJI.repeat(12)} ` }).ok).toBe(true);
    expect(validate({ new_condition: EMOJI.repeat(13) })).toEqual(
      refused('ENG-033'),
    );
  });

  it('ENG-033: refuses a condition that remains after the removal', () => {
    expect(
      validate({ new_condition: ' tired ', removed_condition: 'wet' }, [
        'tired',
        'wet',
      ]),
    ).toEqual(refused('ENG-033'));
  });

  it('ENG-033: accepts the condition that the same answer removes', () => {
    expect(
      validate({ new_condition: 'wet', removed_condition: 'wet' }, ['wet']).ok,
    ).toBe(true);
  });

  it('ENG-034: refuses one condition too many, but accepts a replacement', () => {
    const full = ['tired', 'wet', 'cold'];

    expect(validate({ new_condition: 'lost' }, full)).toEqual(
      refused('ENG-034'),
    );
    expect(
      validate({ new_condition: 'lost', removed_condition: 'wet' }, full).ok,
    ).toBe(true);
  });

  it.each(['', ' \n ', 'x'.repeat(61)])(
    'ENG-035: refuses the narration %j, blank or too long',
    (narration) => {
      expect(validate({ narration })).toEqual(refused('ENG-035'));
    },
  );

  it('ENG-035: counts the length in code points', () => {
    expect(validate({ narration: EMOJI.repeat(60) }).ok).toBe(true);
    expect(validate({ narration: EMOJI.repeat(61) })).toEqual(
      refused('ENG-035'),
    );
  });
});

describe('validateResolutionAnswer', () => {
  const validate = (answer: unknown, isFinal = false) =>
    validateResolutionAnswer(answer, {
      reachable: ['convicted'],
      isFinal,
      limits: testLimits,
    });
  const refused = (rule: string) => ({ ok: false, rule });

  it('ENG-073: accepts no ending yet, with the narration trimmed', () => {
    expect(validate({ ending: null, narration: ' Go on. ' })).toEqual({
      ok: true,
      value: { ending: null, narration: 'Go on.' },
    });
  });

  it('ENG-073: accepts a reachable ending before the final turn', () => {
    expect(validate({ ending: 'convicted', narration: 'Guilty.' }).ok).toBe(
      true,
    );
  });

  it.each([
    ['an unreachable ending', { ending: 'acquitted', narration: 'Free.' }],
    ['a missing key', { narration: 'Go on.' }],
    ['an unknown key', { ending: null, narration: 'Go on.', action: null }],
    ['text', 'Guilty.'],
  ])('ENG-073: refuses %s', (_name, answer) => {
    expect(validate(answer)).toEqual(refused('ENG-073'));
  });

  it('ENG-073, ENG-035: refuses a blank or too long narration', () => {
    expect(validate({ ending: null, narration: ' ' })).toEqual(
      refused('ENG-035'),
    );
    expect(validate({ ending: null, narration: 'x'.repeat(61) })).toEqual(
      refused('ENG-035'),
    );
  });

  it('ENG-074: on the final turn, an ending is required', () => {
    expect(validate({ ending: null, narration: 'Go on.' }, true)).toEqual(
      refused('ENG-074'),
    );
    expect(
      validate({ ending: 'convicted', narration: 'Guilty.' }, true).ok,
    ).toBe(true);
  });
});
