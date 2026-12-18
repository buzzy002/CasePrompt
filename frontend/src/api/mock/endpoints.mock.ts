// In-memory implementation of `Api` (src/api/endpoints.ts), used when VITE_USE_MOCK=true.
// It follows the rules of SPEC 1.3 and 5.4 that the screens depend on, with fake answers as in
// 3.5. The state lives in the closure of createMockApi(): a page reload resets everything.

import { ApiError } from '../client.js';
import { imageUrl } from '../endpoints.js';
import type { AdminUserRow, Api } from '../endpoints.js';
import type {
  AiFailureKind,
  ApiErrorBody,
  EndingView,
  ErrorCode,
  GameSummary,
  GameView,
  ItemView,
  TurnResult,
  TurnView,
} from '../types.js';
import {
  DEMO_PLAYER_EMAIL,
  DRAWER_NARRATION,
  DRAWER_RESULT,
  DRAWER_TRIGGER,
  FAIL_TRIGGER,
  JUDGE_NARRATION,
  MOCK_CALLS,
  MOCK_CASE,
  MOCK_COSTS,
  MOCK_DISCOUNT_CODE,
  MOCK_ENDINGS,
  MOCK_KEY,
  MOCK_LATENCY_MS,
  MOCK_PLANS,
  MOCK_PLAYER_TEXT_MAX,
  MOCK_PREMIUM_PLAN,
  MOCK_REFUSED_PASSWORD,
  MOCK_RESOLUTION_TURN_LIMIT,
  MOCK_TOKEN,
  MOCK_TOKEN_LIFETIME_S,
  SILENT_NARRATION,
  seedAccounts,
  type MockAccount,
} from './data.js';

export type MockApiOptions = {
  // Delay of every call, in milliseconds. Tests pass 0.
  latencyMs?: number;
};

type TurnPhase = 'INVESTIGATION' | 'RESOLUTION';

// All the mock's data is plain JSON: a round trip gives an independent copy, so a screen can
// never change the mock's state by mutating what it received.
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// Status and code of each failure, as in the table of SPEC 3.4.
const SIMULATED_FAILURES: Record<AiFailureKind, [number, ErrorCode]> = {
  TIMEOUT: [504, 'AI_TIMEOUT'],
  UNAVAILABLE: [503, 'AI_UNAVAILABLE'],
  CREDIT_EXHAUSTED: [503, 'AI_CREDIT_EXHAUSTED'],
  UNUSABLE: [502, 'AI_UNUSABLE'],
};

function fail(
  status: number,
  code: ErrorCode,
  message: string,
  details?: ApiErrorBody['details'],
): never {
  throw new ApiError(status, code, message, details);
}

export function createMockApi(options: MockApiOptions = {}): Api {
  const latencyMs = options.latencyMs ?? MOCK_LATENCY_MS;

  const accounts: MockAccount[] = seedAccounts();
  // The player is signed in from the start. The mock does not read the token the client sends:
  // "who is signed in" is simply the last successful login.
  let currentEmail: string | null = DEMO_PLAYER_EMAIL;
  let games: GameView[] = [];
  const owners = new Map<string, string>(); // game id -> user id
  let accountCount = 0;
  let gameCount = 0;

  function wait(): Promise<void> {
    if (latencyMs <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => setTimeout(resolve, latencyMs));
  }

  // ---------- Accounts and access ----------

  function findAccount(email: string): MockAccount | undefined {
    return accounts.find((account) => account.user.email === email);
  }

  function currentAccount(): MockAccount {
    const account =
      currentEmail === null ? undefined : findAccount(currentEmail);
    if (!account) {
      fail(401, 'UNAUTHENTICATED', 'Not signed in.');
    }
    return account;
  }

  function requireAdmin(): MockAccount {
    const account = currentAccount();
    if (account.user.role !== 'ADMINISTRATOR') {
      fail(403, 'FORBIDDEN', 'Administrators only.');
    }
    return account;
  }

  function toRow(account: MockAccount): AdminUserRow {
    const { id, email, role, plan } = account.user;
    return { id, email, role, plan, createdAt: account.createdAt };
  }

  // ---------- Games ----------

  // Someone else's game gives the same 404 as an unknown one (ENG-020).
  function findGame(gameId: string): GameView {
    const account = currentAccount();
    const game = games.find((candidate) => candidate.id === gameId);
    if (!game || owners.get(game.id) !== account.user.id) {
      fail(404, 'NOT_FOUND', 'Game not found.');
    }
    return game;
  }

  // ENG-021: 1 to PLAYER_TEXT_MAX characters after trimming, counted in code points. Checked
  // before the game is looked up, as in the real API (1.3, steps 3 and 4).
  function checkText(text: string): string {
    const trimmed = text.trim();
    const length = [...trimmed].length;
    if (length < 1 || length > MOCK_PLAYER_TEXT_MAX) {
      fail(400, 'VALIDATION_FAILED', 'Invalid text length.', [
        {
          path: 'text',
          message: `The text must have 1 to ${MOCK_PLAYER_TEXT_MAX} characters.`,
        },
      ]);
    }
    return trimmed;
  }

  // AI-063: the administrator's simulated failure applies to their own games (the only ones
  // findGame returns), and changes nothing in the game (ENG-040).
  function checkSimulatedFailure(): void {
    const kind = currentAccount().user.simulatedFailure;
    if (kind !== null) {
      const [status, code] = SIMULATED_FAILURES[kind];
      fail(status, code, 'Simulated failure.');
    }
  }

  // Same order as section 1.3: finished game, then wrong phase (ENG-013, ENG-014).
  function checkPhase(game: GameView, expected: TurnPhase): void {
    if (game.phase === 'FINISHED') {
      fail(409, 'GAME_FINISHED', 'This game is over.');
    }
    if (game.phase !== expected) {
      fail(
        409,
        'WRONG_PHASE',
        `This game is not in the ${expected.toLowerCase()} phase.`,
      );
    }
  }

  // The turn number counts every stored turn across both phases (ENG-055).
  function addTurn(
    game: GameView,
    phase: TurnPhase,
    playerText: string,
    narration: string,
    result: string | null,
  ): TurnView {
    const turn: TurnView = {
      number: game.history.length + 1,
      phase,
      playerText,
      narration,
      aiGenerated: true,
      result,
    };
    game.history.push(turn);
    return turn;
  }

  function turnResult(
    game: GameView,
    turn: TurnView,
    itemsGained: ItemView[],
    ending: EndingView | null,
  ): TurnResult {
    return clone({
      turn,
      itemsGained,
      game: {
        phase: game.phase,
        actionsLeft: game.actionsLeft,
        resolutionTurnsLeft: game.resolutionTurnsLeft,
      },
      ending,
    });
  }

  // The first reachable ending by ascending code, like the fake provider (AI-061, ENG-071).
  function pickEnding(game: GameView): EndingView {
    const owned = game.evidenceFile.map((item) => item.code);
    const reachable = MOCK_ENDINGS.find((candidate) =>
      candidate.requiresItems.every((code) => owned.includes(code)),
    );
    if (!reachable) {
      fail(500, 'INTERNAL_ERROR', 'No reachable ending in the mock case.');
    }
    return reachable.ending;
  }

  function toSummary(game: GameView): GameSummary {
    return {
      id: game.id,
      caseId: game.case.id,
      caseTitle: game.case.title,
      phase: game.phase,
      outcome: game.ending?.outcome ?? null,
      startedAt: game.startedAt,
      finishedAt: game.finishedAt,
    };
  }

  // ---------- Checkout ----------

  // Both checkout routes check ALREADY_ON_PLAN first, then the code (API-026).
  function checkDiscount(plan: 'PREMIUM', discountCode: string): MockAccount {
    const account = currentAccount();
    if (account.user.plan === plan) {
      fail(409, 'ALREADY_ON_PLAN', 'The user already has this plan.');
    }
    const code = discountCode.trim().toLowerCase();
    if (code === '' || code !== MOCK_DISCOUNT_CODE.toLowerCase()) {
      fail(400, 'INVALID_DISCOUNT_CODE', 'Unknown discount code.');
    }
    return account;
  }

  // ---------- The API ----------

  const api: Api = {
    async register(email, password) {
      await wait();
      const normalized = email.trim().toLowerCase();
      const details: NonNullable<ApiErrorBody['details']> = [];
      if (
        !/^[^\s@]+@[^\s@]+$/.test(normalized) ||
        [...normalized].length > 254
      ) {
        details.push({
          path: 'email',
          message: 'Enter a valid email address.',
        });
      }
      // Passwords are never trimmed (section 0).
      const passwordLength = [...password].length;
      if (passwordLength < 8 || passwordLength > 128) {
        details.push({
          path: 'password',
          message: 'The password must have 8 to 128 characters.',
        });
      }
      if (details.length > 0) {
        fail(400, 'VALIDATION_FAILED', 'Validation failed.', details);
      }
      if (findAccount(normalized)) {
        fail(409, 'EMAIL_TAKEN', 'An account already exists with this email.');
      }
      accountCount += 1;
      const account: MockAccount = {
        user: {
          id: `mock-user-${accountCount}`,
          email: normalized,
          role: 'PLAYER',
          plan: 'FREE',
          simulatedFailure: null,
        },
        createdAt: new Date().toISOString(),
      };
      accounts.push(account);
      return clone(account.user);
    },

    // Any password works for a known email, except the refused one. An unknown email gets the
    // same error as a wrong password (API-020).
    async login(email, password) {
      await wait();
      const account = findAccount(email.trim().toLowerCase());
      if (!account || password === '' || password === MOCK_REFUSED_PASSWORD) {
        fail(401, 'INVALID_CREDENTIALS', 'Wrong email or password.');
      }
      currentEmail = account.user.email;
      return { accessToken: MOCK_TOKEN, expiresIn: MOCK_TOKEN_LIFETIME_S };
    },

    async me() {
      await wait();
      return clone(currentAccount().user);
    },

    // Deletes the account and its games at once (API-021, DATA-006).
    async deleteMe(password) {
      await wait();
      const account = currentAccount();
      if (password === '' || password === MOCK_REFUSED_PASSWORD) {
        fail(401, 'INVALID_CREDENTIALS', 'Wrong email or password.');
      }
      accounts.splice(accounts.indexOf(account), 1);
      games = games.filter((game) => owners.get(game.id) !== account.user.id);
      currentEmail = null;
    },

    async plans() {
      await wait();
      return clone(MOCK_PLANS);
    },

    async checkoutDiscount(plan, discountCode) {
      await wait();
      checkDiscount(plan, discountCode);
      return {
        plan: MOCK_PREMIUM_PLAN.plan,
        price: MOCK_PREMIUM_PLAN.price,
        discountPercent: 100,
        total: '0.00',
        currency: MOCK_PREMIUM_PLAN.currency,
      };
    },

    async checkout(plan, discountCode) {
      await wait();
      const account = checkDiscount(plan, discountCode);
      account.user.plan = plan;
      return clone(account.user);
    },

    async listCases() {
      await wait();
      currentAccount();
      return [clone(MOCK_CASE)];
    },

    async getCase(caseId) {
      await wait();
      currentAccount();
      if (caseId !== MOCK_CASE.id) {
        fail(404, 'NOT_FOUND', 'Case not found.');
      }
      return clone(MOCK_CASE);
    },

    // The mock does not enforce the monthly quota.
    async startGame(caseId) {
      await wait();
      const account = currentAccount();
      if (caseId !== MOCK_CASE.id) {
        fail(404, 'NOT_FOUND', 'Case not found.');
      }
      gameCount += 1;
      const game: GameView = {
        id: `mock-game-${gameCount}`,
        case: clone(MOCK_CASE),
        phase: 'INVESTIGATION',
        actionsLeft: MOCK_CASE.actionLimit,
        resolutionTurnsLeft: MOCK_RESOLUTION_TURN_LIMIT,
        playerTextMax: MOCK_PLAYER_TEXT_MAX,
        blocked: false,
        evidenceFile: [],
        history: [],
        ending: null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
      };
      games.push(game);
      owners.set(game.id, account.user.id);
      return clone(game);
    },

    // Newest first, as the real API returns them.
    async listGames() {
      await wait();
      const account = currentAccount();
      return games
        .filter((game) => owners.get(game.id) === account.user.id)
        .map(toSummary)
        .reverse();
    },

    async getGame(gameId) {
      await wait();
      return clone(findGame(gameId));
    },

    async investigationTurn(gameId, text) {
      await wait();
      currentAccount();
      const playerText = checkText(text);
      const game = findGame(gameId);
      checkPhase(game, 'INVESTIGATION');

      // A failed turn changes nothing (ENG-040).
      checkSimulatedFailure();
      if (playerText.toLowerCase() === FAIL_TRIGGER) {
        fail(503, 'AI_UNAVAILABLE', 'The game master is unavailable.');
      }

      const itemsGained: ItemView[] = [];
      let narration = SILENT_NARRATION;
      let result: string | null = null;
      const keyOwned = game.evidenceFile.some(
        (item) => item.code === MOCK_KEY.code,
      );
      if (playerText.toLowerCase().includes(DRAWER_TRIGGER) && !keyOwned) {
        game.evidenceFile.push({ ...MOCK_KEY });
        itemsGained.push({ ...MOCK_KEY });
        narration = DRAWER_NARRATION;
        result = DRAWER_RESULT;
      }

      // Every successful turn costs one action, triggered or not (ENG-052, ENG-054).
      game.actionsLeft -= 1;
      const turn = addTurn(
        game,
        'INVESTIGATION',
        playerText,
        narration,
        result,
      );
      if (game.actionsLeft === 0) {
        game.phase = 'RESOLUTION';
      }
      return turnResult(game, turn, itemsGained, null);
    },

    async resolutionTurn(gameId, text) {
      await wait();
      currentAccount();
      const playerText = checkText(text);
      const game = findGame(gameId);
      checkPhase(game, 'RESOLUTION');

      checkSimulatedFailure();
      if (playerText.toLowerCase() === FAIL_TRIGGER) {
        fail(503, 'AI_UNAVAILABLE', 'The game master is unavailable.');
      }

      // The last reply must end the game (ENG-072, ENG-074).
      const isFinalTurn = game.resolutionTurnsLeft === 1;
      game.resolutionTurnsLeft -= 1;
      const turn = addTurn(
        game,
        'RESOLUTION',
        playerText,
        JUDGE_NARRATION,
        null,
      );
      let ending: EndingView | null = null;
      if (isFinalTurn) {
        ending = pickEnding(game);
        game.ending = ending;
        game.phase = 'FINISHED';
        game.finishedAt = new Date().toISOString();
      }
      return turnResult(game, turn, [], ending);
    },

    // Early resolution: no turn stored, actionsLeft unchanged (ENG-015). It makes no model
    // call, so a simulated failure does not apply (AI-063).
    async goToTrial(gameId) {
      await wait();
      const game = findGame(gameId);
      checkPhase(game, 'INVESTIGATION');
      game.phase = 'RESOLUTION';
      return clone(game);
    },

    async listUsers() {
      await wait();
      requireAdmin();
      return accounts.map(toRow);
    },

    async patchUser(userId, plan) {
      await wait();
      requireAdmin();
      const account = accounts.find(
        (candidate) => candidate.user.id === userId,
      );
      if (!account) {
        fail(404, 'NOT_FOUND', 'User not found.');
      }
      account.user.plan = plan;
      return toRow(account);
    },

    // Changes the caller's own simulated failure only (API-031).
    async setSimulatedFailure(kind) {
      await wait();
      const admin = requireAdmin();
      admin.user.simulatedFailure = kind;
      return { kind };
    },

    // Fixed figures: the mock ignores `from` and `to`.
    async costs() {
      await wait();
      requireAdmin();
      return clone(MOCK_COSTS);
    },

    // Newest first, `limit` rows per page (default 50, at most 100), cursor = id of the last
    // row of the previous page, nextCursor null on the last page (OPS-013).
    async calls(options) {
      await wait();
      requireAdmin();
      const limit = options?.limit ?? 50;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        fail(400, 'VALIDATION_FAILED', 'Invalid limit.', [
          {
            path: 'limit',
            message: 'The limit must be a whole number from 1 to 100.',
          },
        ]);
      }
      let start = 0;
      if (options?.cursor) {
        const index = MOCK_CALLS.findIndex((row) => row.id === options.cursor);
        if (index < 0) {
          fail(400, 'VALIDATION_FAILED', 'Unknown cursor.', [
            { path: 'cursor', message: 'Unknown cursor.' },
          ]);
        }
        start = index + 1;
      }
      const rows = MOCK_CALLS.slice(start, start + limit);
      const last = rows[rows.length - 1];
      const hasMore = start + limit < MOCK_CALLS.length;
      return {
        rows: clone(rows),
        nextCursor: hasMore && last ? last.id : null,
      };
    },

    imageUrl,
  };

  return api;
}

// The instance the app uses (src/api/index.ts), with the default latency.
export const mockApi: Api = createMockApi();
