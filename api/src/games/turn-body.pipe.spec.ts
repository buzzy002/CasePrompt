import { codePointLength } from '../common/text.js';
import { AppException } from '../common/errors.js';
import { loadConfig } from '../config/config.js';
import { TurnBodyPipe } from './turn-body.pipe.js';

const config = unitConfig();
const max = config.constants.PLAYER_TEXT_MAX;
const pipe = new TurnBodyPipe(config);

function refusal(body: unknown): AppException {
  try {
    pipe.transform(body);
  } catch (error) {
    if (error instanceof AppException) return error;
    throw error;
  }
  throw new Error('The body was accepted.');
}

describe('TurnBodyPipe', () => {
  it('ENG-021: returns the text trimmed, as typed (not cleaned)', () => {
    expect(pipe.transform({ text: '  I read <player>it</player>  ' })).toEqual({
      text: 'I read <player>it</player>',
    });
  });

  it('ENG-000, API-003: any other key gives 400 VALIDATION_FAILED', () => {
    for (const body of [
      { text: 'Hi.', items: ['letter'] },
      { text: 'Hi.', state: {} },
      { text: 'Hi.', history: [] },
    ]) {
      expect(refusal(body).toBody()).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_FAILED',
      });
    }
  });

  it('ENG-021: missing, not a string, empty or blank text gives 400', () => {
    for (const body of [
      undefined,
      {},
      { text: 1 },
      { text: '' },
      { text: ' \n\t ' },
    ]) {
      expect(refusal(body).toBody().code).toBe('VALIDATION_FAILED');
    }
  });

  it('ENG-021, section 0: 1 to PLAYER_TEXT_MAX code points after trimming', () => {
    expect(pipe.transform({ text: ` ${'é'.repeat(max)} ` }).text).toHaveLength(
      max,
    );
    // An emoji is 1 character but 2 UTF-16 units.
    expect(pipe.transform({ text: '🔍'.repeat(max) }).text).toBe(
      '🔍'.repeat(max),
    );
    expect(refusal({ text: '🔍'.repeat(max + 1) }).toBody().code).toBe(
      'VALIDATION_FAILED',
    );
    expect(refusal({ text: 'x'.repeat(max + 1) }).toBody().details).toEqual([
      { path: 'text', message: `Must be at most ${max} characters long.` },
    ]);
  });

  it('ENG-021: the length is measured before the cleaning of AI-012', () => {
    // Tags make the text longer than the limit, the cleaned copy would fit.
    const tagged = `<player>${'x'.repeat(max - 8)}`;
    expect(codePointLength(tagged)).toBe(max);
    expect(pipe.transform({ text: tagged }).text).toBe(tagged);
    expect(refusal({ text: `${tagged}x` }).toBody().code).toBe(
      'VALIDATION_FAILED',
    );
  });

  it('ENG-021, AI-012: a text that is empty once cleaned gives 400', () => {
    for (const text of [
      '<player',
      '</PLAYER',
      '<pl<playerayer',
      ' <player </player ',
    ]) {
      expect(refusal({ text }).toBody()).toMatchObject({
        code: 'VALIDATION_FAILED',
        details: [
          {
            path: 'text',
            message: 'Must not be empty once <player> tags are removed.',
          },
        ],
      });
    }
  });
});

/** The configuration with its defaults, without any environment: no database here. */
function unitConfig() {
  return loadConfig({
    JWT_SECRET: 'x'.repeat(32),
    DATABASE_URL: 'postgresql://unused',
    AI_PROVIDER: 'fake',
  });
}
