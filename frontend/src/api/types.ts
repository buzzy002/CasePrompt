// Shapes of the HTTP API (SPEC 5.3) and of its errors (SPEC 5.2, API-010, API-011).
// Field for field, nothing more. Money and dates are strings (API-006).

export type Role = 'PLAYER' | 'ADMINISTRATOR';
export type Plan = 'FREE' | 'PREMIUM';
export type Side = 'DEFENCE' | 'PROSECUTION';
export type Phase = 'INVESTIGATION' | 'RESOLUTION' | 'FINISHED';
export type Outcome = 'WIN' | 'MIXED' | 'LOSS';
export type AiFailureKind =
  'TIMEOUT' | 'UNAVAILABLE' | 'CREDIT_EXHAUSTED' | 'UNUSABLE';

export type UserView = {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  simulatedFailure: AiFailureKind | null;
};

export type CaseView = {
  id: string;
  title: string;
  side: Side;
  actionLimit: number;
  intro: string;
  sceneImage: string;
  resolutionCharacter: string;
  resolutionImage: string;
};

export type TurnView = {
  number: number;
  // A turn is never played in a finished game (DATA-021).
  phase: Exclude<Phase, 'FINISHED'>;
  playerText: string;
  narration: string;
  aiGenerated: true;
  result: string | null;
};

export type ItemView = {
  code: string;
  name: string;
  evidence: boolean;
  // API-063: null when the case file gives none.
  description: string | null;
  image: string | null;
};

export type EndingView = {
  code: string;
  outcome: Outcome;
  text: string;
};

export type GameView = {
  id: string;
  case: CaseView;
  phase: Phase;
  actionsLeft: number;
  resolutionTurnsLeft: number;
  playerTextMax: number;
  blocked: boolean;
  evidenceFile: ItemView[];
  history: TurnView[];
  ending: EndingView | null;
  startedAt: string;
  finishedAt: string | null;
};

export type PlanView = {
  plan: Plan;
  name: string;
  gamesPerMonth: number;
  price: string;
  currency: string;
};

export type CheckoutQuote = {
  plan: Plan;
  price: string;
  discountPercent: number;
  total: string;
  currency: string;
};

export type GameSummary = {
  id: string;
  caseId: string;
  caseTitle: string;
  phase: Phase;
  outcome: Outcome | null;
  startedAt: string;
  finishedAt: string | null;
};

export type TurnResult = {
  turn: TurnView;
  itemsGained: ItemView[];
  game: {
    phase: Phase;
    actionsLeft: number;
    resolutionTurnsLeft: number;
  };
  ending: EndingView | null;
};

// Every code of the API-011 table. Adding one means adding it to the spec first.
export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'GAME_FINISHED'
  | 'WRONG_PHASE'
  | 'TURN_IN_PROGRESS'
  | 'GAME_BLOCKED'
  | 'ALREADY_ON_PLAN'
  | 'INVALID_DISCOUNT_CODE'
  | 'QUOTA_EXHAUSTED'
  | 'TOO_MANY_REQUESTS'
  | 'AI_UNUSABLE'
  | 'AI_UNAVAILABLE'
  | 'AI_CREDIT_EXHAUSTED'
  | 'AI_TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

// Body of every error response (API-010). `details` only for VALIDATION_FAILED.
export type ApiErrorBody = {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details?: { path: string; message: string }[];
};
