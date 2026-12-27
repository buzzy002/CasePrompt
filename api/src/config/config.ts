import { z } from 'zod';
import { codePointLength } from '../common/text.js';

/**
 * The only file that reads process.env (section 0.1, SEC-004). Every other file
 * gets its configuration by injecting AppConfig.
 */

/** Thrown at startup when the environment is invalid. Names variables, never values. */
export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration: ${problems.join('; ')}.`);
    this.name = 'ConfigError';
  }
}

type Env = Record<string, string | undefined>;

// Section 0.1: whole numbers are written with digits only and are at least 1.
const wholeNumber = (max = Number.MAX_SAFE_INTEGER) =>
  z
    .string()
    .regex(/^\d+$/, { error: 'must be a whole number', abort: true })
    .transform(Number)
    .refine((n) => n >= 1 && n <= max, {
      error: `must be between 1 and ${max}`,
    });

// Section 0.1: positive decimal numbers, kept as strings so no precision is lost (API-006).
const positiveDecimal = z
  .string()
  .regex(/^\d+(\.\d+)?$/, {
    error: 'must be a decimal number such as 4.99',
    abort: true,
  })
  .refine((s) => /[1-9]/.test(s), { error: 'must be greater than 0' });

const nonEmpty = z
  .string()
  .trim()
  .refine((s) => s.length > 0, { error: 'must not be empty' });

/** OPS-006: split on commas, each code trimmed, empty entries dropped. */
export function parseDiscountCodes(value: string): string[] {
  return value
    .split(',')
    .map((code) => code.trim())
    .filter((code) => code.length > 0);
}

/** Below this, the HMAC key that signs the tokens can be brute-forced. */
export const MIN_JWT_SECRET_BYTES = 32;

/** Section 0.1: tunable constants, with their defaults. */
const constantsSchema = z.object({
  RESOLUTION_TURN_LIMIT: wholeNumber().default(5),
  HISTORY_WINDOW: wholeNumber().default(5),
  PLAYER_TEXT_MAX: wholeNumber().default(500),
  NARRATION_MAX: wholeNumber().default(1000),
  CONDITION_MAX_LENGTH: wholeNumber().default(100),
  CONDITION_MAX_COUNT: wholeNumber().default(5),
  AI_TIMEOUT_MS: wholeNumber().default(30000),
  TURN_LOCK_MARGIN_MS: wholeNumber().default(30000),
  QUOTA_FREE_GAMES_PER_MONTH: wholeNumber().default(3),
  QUOTA_PREMIUM_GAMES_PER_MONTH: wholeNumber().default(30),
  PLAN_FREE_NAME: nonEmpty.default('Rookie'),
  PLAN_PREMIUM_NAME: nonEmpty.default('Detective'),
  PLAN_PREMIUM_PRICE: positiveDecimal.default('4.99'),
  PLAN_CURRENCY: z
    .string()
    .regex(/^[A-Z]{3}$/, { error: 'must be three capital letters' })
    .default('EUR'),
  USD_TO_EUR_RATE: positiveDecimal.default('0.86'),
  DISCOUNT_CODES: z.string().default('').transform(parseDiscountCodes),
  MAX_UNUSABLE_ANSWERS_PER_GAME: wholeNumber().default(10),
});

/** Secrets and deployment settings (SEC-004, AI-001). */
const settingsSchema = z
  .object({
    NODE_ENV: z.string().optional(),
    PORT: wholeNumber(65535).default(3000),
    JWT_SECRET: z
      .string({ error: 'is required' })
      .trim()
      .refine((s) => Buffer.byteLength(s, 'utf8') >= MIN_JWT_SECRET_BYTES, {
        error: `must be at least ${MIN_JWT_SECRET_BYTES} bytes long`,
      }),
    DATABASE_URL: z.string({ error: 'is required' }),
    AI_PROVIDER: z.enum(['fake', 'openrouter'], {
      error: (issue) =>
        issue.input === undefined
          ? 'is required'
          : 'must be fake or openrouter',
    }),
    OPENROUTER_API_KEY: z.string().optional(),
    OPENROUTER_MODEL: z.string().optional(),
    FRONT_URL: z
      .url({ protocol: /^https?$/, error: 'must be an http(s) URL' })
      .transform((url) => new URL(url).origin)
      .optional(),
  })
  .superRefine((env, ctx) => {
    // AI-001, SEC-004: required when AI_PROVIDER=openrouter.
    if (env.AI_PROVIDER === 'openrouter') {
      for (const name of ['OPENROUTER_API_KEY', 'OPENROUTER_MODEL'] as const) {
        if (env[name] === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [name],
            message: 'is required when AI_PROVIDER is openrouter',
          });
        }
      }
    }
    // SEC-004: FRONT_URL is required in production.
    if (env.NODE_ENV === 'production' && env.FRONT_URL === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['FRONT_URL'],
        message: 'is required in production',
      });
    }
  });

export type Constants = z.output<typeof constantsSchema>;

/** The parsed configuration, typed and injectable (section 0.1, SEC-004). */
export class AppConfig {
  constructor(
    /** The constants of section 0.1. */
    readonly constants: Readonly<Constants>,
    readonly port: number,
    readonly isProduction: boolean,
    readonly jwtSecret: string,
    readonly databaseUrl: string,
    readonly ai: Readonly<{
      provider: 'fake' | 'openrouter';
      openRouterApiKey?: string;
      openRouterModel?: string;
    }>,
    /** The origin allowed by CORS (SEC-003); undefined allows no cross origin. */
    readonly frontUrl?: string,
  ) {
    Object.freeze(this);
  }
}

/** Empty values (`JWT_SECRET=` in a .env file) count as missing. */
function withoutEmpty(env: Env): Env {
  const result: Env = {};
  for (const [name, value] of Object.entries(env)) {
    if (value !== undefined && value.trim() !== '') {
      result[name] = value;
    }
  }
  return result;
}

function problemsOf(error: z.ZodError): string[] {
  // Only the variable name and a fixed reason: never the value (SEC-004).
  return error.issues.map(
    (issue) => `${String(issue.path[0])} ${issue.message}`,
  );
}

/**
 * Parses the environment. Throws a ConfigError naming every invalid or missing
 * variable, so the API refuses to start (section 0.1, SEC-004, AI-001).
 */
export function loadConfig(env: Env = process.env): AppConfig {
  const values = withoutEmpty(env);
  const constants = constantsSchema.safeParse(values);
  const settings = settingsSchema.safeParse(values);
  const problems = [
    ...(constants.success ? [] : problemsOf(constants.error)),
    ...(settings.success ? [] : problemsOf(settings.error)),
  ];
  if (!constants.success || !settings.success) {
    throw new ConfigError(problems);
  }
  const s = settings.data;
  return new AppConfig(
    Object.freeze({
      ...constants.data,
      DISCOUNT_CODES: Object.freeze(constants.data.DISCOUNT_CODES) as string[],
    }),
    s.PORT,
    s.NODE_ENV === 'production',
    s.JWT_SECRET,
    s.DATABASE_URL,
    {
      provider: s.AI_PROVIDER,
      openRouterApiKey: s.OPENROUTER_API_KEY,
      openRouterModel: s.OPENROUTER_MODEL,
    },
    s.FRONT_URL,
  );
}

/** Default password of the seeded accounts, for local development only. */
export const DEV_SEED_PASSWORD = 'password123';

/** Settings of `npm run db:seed` (step B2), which never runs in production. */
export interface SeedConfig {
  readonly isProduction: boolean;
  readonly databaseUrl: string;
  /** SEED_PASSWORD, measured as typed: never trimmed (section 0, API-020). */
  readonly seedPassword: string;
}

const seedSchema = z.object({
  NODE_ENV: z.string().optional(),
  DATABASE_URL: z.string({ error: 'is required' }),
  // API-020: 8 to 128 characters, so the seeded accounts can log in.
  SEED_PASSWORD: z
    .string()
    .refine((s) => codePointLength(s) >= 8 && codePointLength(s) <= 128, {
      error: 'must be 8 to 128 characters long',
    })
    .default(DEV_SEED_PASSWORD),
});

/**
 * Parses the seed's settings. The seed only needs the database, so it does not
 * require JWT_SECRET or AI_PROVIDER like the API does (SEC-004).
 */
export function loadSeedConfig(env: Env = process.env): SeedConfig {
  // An empty SEED_PASSWORD counts as unset (SEC-004), but one made only of
  // spaces is a typed value: passwords are never trimmed (section 0), so it is
  // refused instead of being replaced by the development default.
  const password = env['SEED_PASSWORD'];
  const blank =
    password !== undefined && password !== '' && password.trim() === '';
  const parsed = seedSchema.safeParse(withoutEmpty(env));
  const problems = [
    ...(blank ? ['SEED_PASSWORD must not be only spaces'] : []),
    ...(parsed.success ? [] : problemsOf(parsed.error)),
  ];
  if (!parsed.success || blank) {
    throw new ConfigError(problems);
  }
  return Object.freeze({
    isProduction: parsed.data.NODE_ENV === 'production',
    databaseUrl: parsed.data.DATABASE_URL,
    seedPassword: parsed.data.SEED_PASSWORD,
  });
}

/**
 * A copy of the current environment, for tests that need a real setting such as
 * DATABASE_URL (loaded from api/.env by dotenv). Only this file reads process.env.
 */
export function currentEnvironment(): Env {
  return { ...process.env };
}

/** Settings of the server scripts, which only need the database. */
export interface DatabaseConfig {
  readonly databaseUrl: string;
  /** `case:load --reset-games` is refused in production (CASE-036). */
  readonly isProduction: boolean;
}

const databaseSchema = z.object({
  NODE_ENV: z.string().optional(),
  DATABASE_URL: z.string({ error: 'is required' }),
});

/**
 * Parses the settings of a server script that only needs the database, such as
 * `npm run make-admin` (API-030) or `npm run case:load` (CASE-030). Unlike the API, it does not require JWT_SECRET
 * or AI_PROVIDER, and it runs in production too.
 */
export function loadDatabaseConfig(env: Env = process.env): DatabaseConfig {
  const parsed = databaseSchema.safeParse(withoutEmpty(env));
  if (!parsed.success) {
    throw new ConfigError(problemsOf(parsed.error));
  }
  return Object.freeze({
    databaseUrl: parsed.data.DATABASE_URL,
    isProduction: parsed.data.NODE_ENV === 'production',
  });
}
