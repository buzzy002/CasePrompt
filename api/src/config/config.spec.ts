import { ConfigError, loadConfig, parseDiscountCodes } from './config.js';

const SECRET = 'x'.repeat(32);
const REQUIRED = {
  JWT_SECRET: SECRET,
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
  AI_PROVIDER: 'fake',
};

function problemsFor(env: Record<string, string | undefined>): string[] {
  try {
    loadConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).problems;
  }
  throw new Error('expected loadConfig to throw');
}

describe('loadConfig', () => {
  it('section 0.1: applies every default', () => {
    const config = loadConfig(REQUIRED);
    expect(config.constants).toEqual({
      RESOLUTION_TURN_LIMIT: 5,
      HISTORY_WINDOW: 5,
      PLAYER_TEXT_MAX: 500,
      NARRATION_MAX: 1000,
      CONDITION_MAX_LENGTH: 100,
      CONDITION_MAX_COUNT: 5,
      AI_TIMEOUT_MS: 30000,
      TURN_LOCK_MARGIN_MS: 30000,
      QUOTA_FREE_GAMES_PER_MONTH: 3,
      QUOTA_PREMIUM_GAMES_PER_MONTH: 30,
      PLAN_FREE_NAME: 'Rookie',
      PLAN_PREMIUM_NAME: 'Detective',
      PLAN_PREMIUM_PRICE: '4.99',
      PLAN_CURRENCY: 'EUR',
      USD_TO_EUR_RATE: '0.86',
      DISCOUNT_CODES: [],
      MAX_UNUSABLE_ANSWERS_PER_GAME: 10,
    });
    expect(config.port).toBe(3000);
    expect(config.isProduction).toBe(false);
    expect(config.ai.provider).toBe('fake');
    expect(config.frontUrl).toBeUndefined();
  });

  it('section 0.1: reads overridden values', () => {
    const config = loadConfig({
      ...REQUIRED,
      PLAYER_TEXT_MAX: '200',
      PLAN_PREMIUM_PRICE: '9.50',
      PLAN_CURRENCY: 'USD',
      PORT: '8080',
      FRONT_URL: 'https://caseprompt.example/',
    });
    expect(config.constants.PLAYER_TEXT_MAX).toBe(200);
    expect(config.constants.PLAN_PREMIUM_PRICE).toBe('9.50');
    expect(config.constants.PLAN_CURRENCY).toBe('USD');
    expect(config.port).toBe(8080);
    expect(config.frontUrl).toBe('https://caseprompt.example');
  });

  it.each([
    ['RESOLUTION_TURN_LIMIT', '0'],
    ['HISTORY_WINDOW', '-1'],
    ['PLAYER_TEXT_MAX', '2.5'],
    ['NARRATION_MAX', 'abc'],
    ['CONDITION_MAX_LENGTH', '1e3'],
    ['CONDITION_MAX_COUNT', '0'],
    ['AI_TIMEOUT_MS', '30s'],
    ['TURN_LOCK_MARGIN_MS', '0'],
    ['QUOTA_FREE_GAMES_PER_MONTH', '0'],
    ['QUOTA_PREMIUM_GAMES_PER_MONTH', 'many'],
    ['MAX_UNUSABLE_ANSWERS_PER_GAME', '0'],
    ['PLAN_PREMIUM_PRICE', '0.00'],
    ['PLAN_PREMIUM_PRICE', '-4.99'],
    ['PLAN_PREMIUM_PRICE', '4,99'],
    ['USD_TO_EUR_RATE', '0'],
    ['USD_TO_EUR_RATE', 'abc'],
    ['PLAN_CURRENCY', 'eur'],
    ['PLAN_CURRENCY', 'EURO'],
    ['PORT', '0'],
    ['PORT', '70000'],
  ])('section 0.1: refuses %s=%s', (name, value) => {
    const problems = problemsFor({ ...REQUIRED, [name]: value });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^${name} `));
  });

  it.each(['JWT_SECRET', 'DATABASE_URL', 'AI_PROVIDER'])(
    'SEC-004: refuses to start without %s',
    (name) => {
      const problems = problemsFor({ ...REQUIRED, [name]: undefined });
      expect(problems).toEqual([`${name} is required`]);
    },
  );

  it('SEC-004: an empty value counts as missing', () => {
    expect(problemsFor({ ...REQUIRED, JWT_SECRET: '  ' })).toEqual([
      'JWT_SECRET is required',
    ]);
  });

  it('SEC-004: refuses a JWT_SECRET shorter than 32 bytes', () => {
    expect(problemsFor({ ...REQUIRED, JWT_SECRET: 'short' })[0]).toMatch(
      /^JWT_SECRET /,
    );
  });

  it('AI-001: refuses an unknown AI_PROVIDER', () => {
    expect(problemsFor({ ...REQUIRED, AI_PROVIDER: 'gpt' })).toEqual([
      'AI_PROVIDER must be fake or openrouter',
    ]);
  });

  it('AI-001: openrouter requires OPENROUTER_API_KEY and OPENROUTER_MODEL', () => {
    expect(problemsFor({ ...REQUIRED, AI_PROVIDER: 'openrouter' })).toEqual([
      'OPENROUTER_API_KEY is required when AI_PROVIDER is openrouter',
      'OPENROUTER_MODEL is required when AI_PROVIDER is openrouter',
    ]);
    const config = loadConfig({
      ...REQUIRED,
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'key',
      OPENROUTER_MODEL: 'some/model',
    });
    expect(config.ai).toEqual({
      provider: 'openrouter',
      openRouterApiKey: 'key',
      openRouterModel: 'some/model',
    });
  });

  it('SEC-004: FRONT_URL is required in production only', () => {
    expect(problemsFor({ ...REQUIRED, NODE_ENV: 'production' })).toEqual([
      'FRONT_URL is required in production',
    ]);
    expect(problemsFor({ ...REQUIRED, FRONT_URL: 'not a url' })).toEqual([
      'FRONT_URL must be an http(s) URL',
    ]);
    const config = loadConfig({
      ...REQUIRED,
      NODE_ENV: 'production',
      FRONT_URL: 'https://caseprompt.example',
    });
    expect(config.isProduction).toBe(true);
  });

  it('SEC-004: error messages name the variable, never its value', () => {
    const secretValue = 'my-secret-value';
    try {
      loadConfig({
        ...REQUIRED,
        JWT_SECRET: secretValue,
        PLAN_CURRENCY: 'secret-currency',
      });
      expect.unreachable();
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('JWT_SECRET');
      expect(message).toContain('PLAN_CURRENCY');
      expect(message).not.toContain(secretValue);
      expect(message).not.toContain('secret-currency');
    }
  });

  it('section 0.1: the configuration cannot be changed at runtime', () => {
    const config = loadConfig(REQUIRED);
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.constants)).toBe(true);
  });
});

describe('parseDiscountCodes', () => {
  it('OPS-006: splits on commas, trims, drops empty entries', () => {
    expect(parseDiscountCodes(' SCHOOL , ,demo2026,')).toEqual([
      'SCHOOL',
      'demo2026',
    ]);
    expect(
      loadConfig({ ...REQUIRED, DISCOUNT_CODES: 'A, B' }).constants
        .DISCOUNT_CODES,
    ).toEqual(['A', 'B']);
  });

  it('OPS-006: empty means no code works', () => {
    expect(parseDiscountCodes('')).toEqual([]);
    expect(parseDiscountCodes(' , ')).toEqual([]);
  });
});
