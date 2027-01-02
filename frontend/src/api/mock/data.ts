// Fixed data of the in-memory mock (see endpoints.mock.ts). Invented, and with nothing secret:
// the mock never holds more than SPEC 5.3 lets the player see (ENG-061).

import type { CallRow, CostsReport } from '../endpoints.js';
import type {
  CaseView,
  EndingView,
  ItemView,
  PlanView,
  UserView,
} from '../types.js';

// ---------- Behaviour constants of the mock ----------
// They stand in for the server's configuration (SPEC 0.1). Screens never import them: they read
// plans() and GameView.playerTextMax, as with the real API (API-025, API-057).

export const MOCK_LATENCY_MS = 300;
export const MOCK_PLAYER_TEXT_MAX = 500;
export const MOCK_RESOLUTION_TURN_LIMIT = 5;
export const MOCK_TOKEN = 'mock-token';
export const MOCK_TOKEN_LIFETIME_S = 86400;

// The only discount code the mock accepts (compared trimmed and ignoring case, OPS-006).
export const MOCK_DISCOUNT_CODE = 'SCHOOL';
// The only password the mock refuses, at login and at account deletion, to test INVALID_CREDENTIALS.
export const MOCK_REFUSED_PASSWORD = 'wrong';

// A turn whose text is exactly this fails with AI_UNAVAILABLE (to test errors).
export const FAIL_TRIGGER = 'fail';
// A turn whose text contains this triggers the drawer action.
export const DRAWER_TRIGGER = 'search the drawer';

// ---------- Texts (AI-061 for the defaults) ----------

export const SILENT_NARRATION =
  'You look around in silence. Nothing seems to have moved.';
export const JUDGE_NARRATION = 'The judge listens without a word.';
export const DRAWER_NARRATION =
  'You pull the drawer open and rummage through it.';
export const DRAWER_RESULT = 'In the drawer: a small brass key.';

// ---------- Accounts ----------

export const DEMO_PLAYER_EMAIL = 'player@caseprompt.local';
export const DEMO_ADMIN_EMAIL = 'admin@caseprompt.local';

export type MockAccount = { user: UserView; createdAt: string };

// A fresh copy on every call: the mock changes plans and simulated failures in place.
export function seedAccounts(): MockAccount[] {
  return [
    {
      user: {
        id: 'mock-user-player',
        email: DEMO_PLAYER_EMAIL,
        role: 'PLAYER',
        plan: 'FREE',
        simulatedFailure: null,
      },
      createdAt: '2026-12-01T09:00:00.000Z',
    },
    {
      user: {
        id: 'mock-user-admin',
        email: DEMO_ADMIN_EMAIL,
        role: 'ADMINISTRATOR',
        plan: 'FREE',
        simulatedFailure: null,
      },
      createdAt: '2026-12-01T08:00:00.000Z',
    },
  ];
}

// ---------- Plans ----------

export const MOCK_FREE_PLAN: PlanView = {
  plan: 'FREE',
  name: 'Rookie',
  gamesPerMonth: 3,
  price: '0.00',
  currency: 'EUR',
};

export const MOCK_PREMIUM_PLAN: PlanView = {
  plan: 'PREMIUM',
  name: 'Detective',
  gamesPerMonth: 30,
  price: '4.99',
  currency: 'EUR',
};

export const MOCK_PLANS: PlanView[] = [MOCK_FREE_PLAN, MOCK_PREMIUM_PLAN];

// ---------- The case ----------

// The image files do not exist: the real ones live in cases/images/ on the API side.
export const MOCK_CASE: CaseView = {
  id: 'mock-study',
  title: 'The Locked Study',
  side: 'DEFENCE',
  actionLimit: 5,
  intro:
    'A collector was found dead in his study, the door locked from the inside. ' +
    'Your client, his assistant, is accused. Find out what really happened.',
  sceneImage: 'mock-study.png',
  resolutionCharacter: 'Judge Moreau',
  resolutionImage: 'mock-court.png',
};

export const MOCK_KEY: ItemView = {
  code: 'key',
  name: 'Brass key',
  evidence: false,
  description: 'A small brass key, worn smooth. No label, no number.',
  image: null,
};

export type MockEnding = { ending: EndingView; requiresItems: string[] };

// Sorted by ascending code, like the fake provider that picks the first reachable ending (AI-061).
// "convicted" has no requirement, so the trial can always end (CASE-027).
export const MOCK_ENDINGS: MockEnding[] = [
  {
    ending: {
      code: 'acquitted',
      outcome: 'WIN',
      text:
        'The judge turns the brass key over in her hand, then looks at the lock of the study. ' +
        'Reasonable doubt: your client walks free.',
    },
    requiresItems: ['key'],
  },
  {
    ending: {
      code: 'convicted',
      outcome: 'LOSS',
      text: 'Without proof, the judge rules against your client. The case is closed.',
    },
    requiresItems: [],
  },
];

// ---------- Administrator data ----------

// Consistent on purpose: totals = sum of the days = sum of the players (OPS-022).
export const MOCK_COSTS: CostsReport = {
  totals: {
    calls: 20,
    failedCalls: 1,
    tokensIn: 30000,
    tokensOut: 6000,
    costEur: '0.00750000',
  },
  perDay: [
    {
      date: '2026-12-01',
      calls: 12,
      failedCalls: 1,
      tokensIn: 18000,
      tokensOut: 3600,
      costEur: '0.00450000',
    },
    {
      date: '2026-12-02',
      calls: 0,
      failedCalls: 0,
      tokensIn: 0,
      tokensOut: 0,
      costEur: '0.00000000',
    },
    {
      date: '2026-12-03',
      calls: 8,
      failedCalls: 0,
      tokensIn: 12000,
      tokensOut: 2400,
      costEur: '0.00300000',
    },
  ],
  perPlayer: [
    {
      userId: 'mock-user-player',
      email: DEMO_PLAYER_EMAIL,
      plan: 'FREE',
      gamesStarted: 2,
      calls: 15,
      costEur: '0.00600000',
    },
    {
      userId: 'mock-user-admin',
      email: DEMO_ADMIN_EMAIL,
      plan: 'FREE',
      gamesStarted: 1,
      calls: 4,
      costEur: '0.00100000',
    },
    // Deleted accounts are grouped in one entry with nulls (OPS-022).
    {
      userId: null,
      email: null,
      plan: null,
      gamesStarted: 0,
      calls: 1,
      costEur: '0.00050000',
    },
  ],
};

// Newest first (OPS-013). costEur = costUsd x 0.86.
export const MOCK_CALLS: CallRow[] = [
  {
    id: 'call-5',
    createdAt: '2026-12-03T18:05:00.000Z',
    userEmail: DEMO_ADMIN_EMAIL,
    gameId: 'mock-game-1',
    phase: 'INVESTIGATION',
    model: 'fake',
    tokensIn: null,
    tokensOut: null,
    costUsd: null,
    costEur: null,
    durationMs: 2,
    success: false,
    failureKind: 'TIMEOUT',
    httpStatus: null,
    simulated: true,
  },
  {
    id: 'call-4',
    createdAt: '2026-12-03T18:01:00.000Z',
    userEmail: DEMO_PLAYER_EMAIL,
    gameId: 'mock-game-1',
    phase: 'INVESTIGATION',
    model: 'example/model',
    tokensIn: null,
    tokensOut: null,
    costUsd: null,
    costEur: null,
    durationMs: 812,
    success: false,
    failureKind: 'UNAVAILABLE',
    httpStatus: 503,
    simulated: false,
  },
  {
    id: 'call-3',
    createdAt: '2026-12-02T10:30:00.000Z',
    userEmail: DEMO_PLAYER_EMAIL,
    gameId: 'mock-game-1',
    phase: 'RESOLUTION',
    model: 'example/model',
    tokensIn: 2100,
    tokensOut: 180,
    costUsd: '0.00031200',
    costEur: '0.00026832',
    durationMs: 2450,
    success: true,
    failureKind: null,
    httpStatus: null,
    simulated: false,
  },
  {
    id: 'call-2',
    createdAt: '2026-12-01T17:12:00.000Z',
    userEmail: DEMO_PLAYER_EMAIL,
    gameId: 'mock-game-1',
    phase: 'INVESTIGATION',
    model: 'example/model',
    tokensIn: 1850,
    tokensOut: 140,
    costUsd: '0.00027900',
    costEur: '0.00023994',
    durationMs: 1980,
    success: true,
    failureKind: null,
    httpStatus: null,
    simulated: false,
  },
  {
    id: 'call-1',
    createdAt: '2026-12-01T17:10:00.000Z',
    // A deleted account: no email, no game (DATA-006).
    userEmail: null,
    gameId: null,
    phase: 'INVESTIGATION',
    model: 'example/model',
    tokensIn: 1700,
    tokensOut: 120,
    costUsd: '0.00025000',
    costEur: '0.00021500',
    durationMs: 1760,
    success: true,
    failureKind: null,
    httpStatus: null,
    simulated: false,
  },
];
