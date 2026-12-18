// One typed function per route of the HTTP API (SPEC 5.4 and 5.5), behind an interface `Api`.
// The front end runs either on the real implementation below or on the in-memory mock of
// src/api/mock/ (chosen in src/api/index.ts).

import { request } from './client.js';
import type {
  AiFailureKind,
  CaseView,
  CheckoutQuote,
  GameSummary,
  GameView,
  Phase,
  Plan,
  PlanView,
  Role,
  TurnResult,
  UserView,
} from './types.js';

// ---------- Shapes of the administrator routes ----------
// Not part of SPEC 5.3: copied field for field from 5.5, OPS-013 and OPS-022.

// GET /api/users and PATCH /api/users/:userId (5.5).
export type AdminUserRow = {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  createdAt: string;
};

// GET /api/admin/costs (OPS-022). Every amount is in euros, as a string with 8 decimals.
export type CostsTotals = {
  calls: number;
  failedCalls: number;
  tokensIn: number;
  tokensOut: number;
  costEur: string;
};

export type CostsPerDay = CostsTotals & { date: string };

export type CostsPerPlayer = {
  userId: string | null;
  email: string | null;
  plan: Plan | null;
  gamesStarted: number;
  calls: number;
  costEur: string;
};

export type CostsReport = {
  totals: CostsTotals;
  perDay: CostsPerDay[];
  perPlayer: CostsPerPlayer[];
};

// GET /api/admin/calls (OPS-013). `phase` is never FINISHED (DATA-021).
export type CallRow = {
  id: string;
  createdAt: string;
  userEmail: string | null;
  gameId: string | null;
  phase: Exclude<Phase, 'FINISHED'>;
  model: string;
  tokensIn: number | null;
  tokensOut: number | null;
  costUsd: string | null;
  costEur: string | null;
  durationMs: number;
  success: boolean;
  failureKind: AiFailureKind | null;
  httpStatus: number | null;
  simulated: boolean;
};

export type CallsPage = {
  rows: CallRow[];
  nextCursor: string | null;
};

// POST /api/auth/login (5.4). `expiresIn` is in seconds.
export type LoginResult = {
  accessToken: string;
  expiresIn: number;
};

// ---------- The interface ----------

export interface Api {
  // Accounts
  register(email: string, password: string): Promise<UserView>;
  login(email: string, password: string): Promise<LoginResult>;
  me(): Promise<UserView>;
  deleteMe(password: string): Promise<void>;

  // Plans and checkout. `plan` can only be PREMIUM (API-026).
  plans(): Promise<PlanView[]>;
  checkoutDiscount(
    plan: 'PREMIUM',
    discountCode: string,
  ): Promise<CheckoutQuote>;
  checkout(plan: 'PREMIUM', discountCode: string): Promise<UserView>;

  // Cases and games
  listCases(): Promise<CaseView[]>;
  getCase(caseId: string): Promise<CaseView>;
  startGame(caseId: string): Promise<GameView>;
  listGames(): Promise<GameSummary[]>;
  getGame(gameId: string): Promise<GameView>;
  investigationTurn(gameId: string, text: string): Promise<TurnResult>;
  resolutionTurn(gameId: string, text: string): Promise<TurnResult>;
  goToTrial(gameId: string): Promise<GameView>;

  // Administrators (5.5). Empty or missing `from` and `to` give the API defaults (OPS-020).
  listUsers(): Promise<AdminUserRow[]>;
  patchUser(userId: string, plan: Plan): Promise<AdminUserRow>;
  setSimulatedFailure(
    kind: AiFailureKind | null,
  ): Promise<{ kind: AiFailureKind | null }>;
  costs(from?: string, to?: string): Promise<CostsReport>;
  calls(options?: {
    limit?: number;
    cursor?: string | null;
  }): Promise<CallsPage>;

  // Case images are public files served by the API (API-041). Not a request: just the URL.
  imageUrl(fileName: string): string;
}

// ---------- Helpers ----------

export function imageUrl(fileName: string): string {
  return '/api/images/' + fileName;
}

const gamePath = (gameId: string): string =>
  `/games/${encodeURIComponent(gameId)}`;

// Adds only the parameters that have a value: an empty one means "use the API default".
function withQuery(
  path: string,
  params: Record<string, string | number | null | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

// ---------- Real implementation ----------

export const realApi: Api = {
  register: (email, password) =>
    request<UserView>('POST', '/auth/register', { email, password }),
  login: (email, password) =>
    request<LoginResult>('POST', '/auth/login', { email, password }),
  me: () => request<UserView>('GET', '/auth/me'),
  deleteMe: (password) => request<void>('DELETE', '/auth/me', { password }),

  plans: () => request<PlanView[]>('GET', '/plans'),
  checkoutDiscount: (plan, discountCode) =>
    request<CheckoutQuote>('POST', '/checkout/discount', {
      plan,
      discountCode,
    }),
  checkout: (plan, discountCode) =>
    request<UserView>('POST', '/checkout', { plan, discountCode }),

  listCases: () => request<CaseView[]>('GET', '/cases'),
  getCase: (caseId) =>
    request<CaseView>('GET', `/cases/${encodeURIComponent(caseId)}`),
  startGame: (caseId) => request<GameView>('POST', '/games', { caseId }),
  listGames: () => request<GameSummary[]>('GET', '/games'),
  getGame: (gameId) => request<GameView>('GET', gamePath(gameId)),
  investigationTurn: (gameId, text) =>
    request<TurnResult>('POST', `${gamePath(gameId)}/investigation/turns`, {
      text,
    }),
  resolutionTurn: (gameId, text) =>
    request<TurnResult>('POST', `${gamePath(gameId)}/resolution/turns`, {
      text,
    }),
  // No body: the early resolution only needs the game id (ENG-015, API-024).
  goToTrial: (gameId) =>
    request<GameView>('POST', `${gamePath(gameId)}/resolution`),

  listUsers: () => request<AdminUserRow[]>('GET', '/users'),
  patchUser: (userId, plan) =>
    request<AdminUserRow>('PATCH', `/users/${encodeURIComponent(userId)}`, {
      plan,
    }),
  setSimulatedFailure: (kind) =>
    request<{ kind: AiFailureKind | null }>('PUT', '/admin/simulated-failure', {
      kind,
    }),
  costs: (from, to) =>
    request<CostsReport>('GET', withQuery('/admin/costs', { from, to })),
  calls: (options) =>
    request<CallsPage>(
      'GET',
      withQuery('/admin/calls', {
        limit: options?.limit,
        cursor: options?.cursor,
      }),
    ),

  imageUrl,
};
