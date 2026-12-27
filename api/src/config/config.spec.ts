import {
  ConfigError,
  DEV_SEED_PASSWORD,
  loadConfig,
  loadSeedConfig,
  parseDiscountCodes,
} from './config.js';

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

describe('loadSeedConfig', () => {
  const DATABASE_URL = REQUIRED.DATABASE_URL;

  it('SEC-004: the seed needs DATABASE_URL only, not JWT_SECRET or AI_PROVIDER', () => {
    const config = loadSeedConfig({ DATABASE_URL });
    expect(config).toEqual({
      isProduction: false,
      databaseUrl: DATABASE_URL,
      seedPassword: DEV_SEED_PASSWORD,
    });
    expect(() => loadSeedConfig({})).toThrow(ConfigError);
  });

  it('SEC-004: SEED_PASSWORD is read as typed, never trimmed (section 0)', () => {
    expect(
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: ' secret pass ' })
        .seedPassword,
    ).toBe(' secret pass ');
    // Empty counts as unset: the development default applies.
    expect(
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: '' }).seedPassword,
    ).toBe(DEV_SEED_PASSWORD);
  });

  it('section 0: a SEED_PASSWORD of spaces only is refused, never replaced by the default', () => {
    try {
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: ' '.repeat(8) });
      throw new Error('expected loadSeedConfig to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).problems).toEqual([
        'SEED_PASSWORD must not be only spaces',
      ]);
    }
  });

  it('API-020: SEED_PASSWORD is 8 to 128 code points, so the seeded accounts can log in', () => {
    expect(() =>
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: 'short' }),
    ).toThrow(ConfigError);
    expect(() =>
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: 'x'.repeat(129) }),
    ).toThrow(ConfigError);
    // Counted in code points: 8 emoji are 8 characters, 16 UTF-16 units.
    expect(
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: '😀'.repeat(8) })
        .seedPassword,
    ).toBe('😀'.repeat(8));
  });

  it('SEC-009: NODE_ENV=production is reported, so the seed can refuse to run', () => {
    expect(
      loadSeedConfig({ DATABASE_URL, NODE_ENV: 'production' }).isProduction,
    ).toBe(true);
  });

  it('SEC-004: error messages name the variable, never its value', () => {
    try {
      loadSeedConfig({ DATABASE_URL, SEED_PASSWORD: 'tiny-pw' });
      throw new Error('expected loadSeedConfig to throw');
    } catch (error) {
      expect((error as ConfigError).problems).toEqual([
        'SEED_PASSWORD must be 8 to 128 characters long',
      ]);
      expect((error as Error).message).not.toContain('tiny-pw');
    }
  });
});

describe('loadDatabaseConfig', () => {
  it('API-030: needs only DATABASE_URL, not JWT_SECRET or AI_PROVIDER', async () => {
    const { loadDatabaseConfig } = await import('./config.js');
    expect(loadDatabaseConfig({ DATABASE_URL: 'postgresql://x' })).toEqual({
      databaseUrl: 'postgresql://x',
      isProduction: false,
    });
  });

  it('CASE-036: reports NODE_ENV=production, so --reset-games can be refused', async () => {
    const { loadDatabaseConfig } = await import('./config.js');
    expect(
      loadDatabaseConfig({
        DATABASE_URL: 'postgresql://x',
        NODE_ENV: 'production',
      }).isProduction,
    ).toBe(true);
  });

  it('SEC-004: refuses to run without DATABASE_URL, naming it', async () => {
    const { ConfigError, loadDatabaseConfig } = await import('./config.js');
    expect(() => loadDatabaseConfig({ DATABASE_URL: ' ' })).toThrow(
      ConfigError,
    );
    expect(() => loadDatabaseConfig({})).toThrow(/DATABASE_URL/);
  });
});
