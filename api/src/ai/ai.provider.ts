/** The phases in which the model is called (ENG-013: never `FINISHED`). */
export type AiPhase = 'INVESTIGATION' | 'RESOLUTION';

export interface AiRequest {
  phase: AiPhase;
  /** The system message, rendered from a template (3.2). */
  system: string;
  /** The user message: the player's text, already cleaned and wrapped (AI-012). */
  user: string;
  /** The action or ending ids the model may answer with this turn (AI-041). */
  allowedIds: string[];
  /** Whether `action` or `ending` may be null this turn (AI-041). */
  nullAllowed: boolean;
  /** ENG-072: the last reply of the resolution, where an ending must be chosen. */
  isFinalTurn: boolean;
}

/** What a call cost, for the call log (AI-002, OPS-010). */
export interface AiUsage {
  /** The model that answered, or the one requested when there was no answer (AI-045). */
  model: string;
  /** Reported by the provider, never estimated: null when it gave none (AI-045). */
  tokensIn: number | null;
  tokensOut: number | null;
  costUsd: number | null;
  durationMs: number;
}

export interface AiResult {
  /** Parsed JSON. The engine still checks it against the rules of the turn (AI-002). */
  answer: unknown;
  usage: AiUsage;
  /** The provider's HTTP status, when it answered with one: for the call log (OPS-010). */
  httpStatus?: number;
  /**
   * The length of the model's raw answer in characters, when the provider has one: the
   * only thing about the answer the server log may hold (AI-051).
   */
  answerLength?: number;
}

/**
 * The only way the engine reaches the model (AI-001). An abstract class rather than an
 * interface: Nest needs a runtime value as injection token.
 */
export abstract class AiProvider {
  /**
   * Makes one attempt, never a retry (AI-004). Rejects with exactly one of
   * `AiTimeoutError`, `AiUnavailableError`, `AiCreditError` or `AiUnusableAnswerError`
   * (AI-002).
   */
  abstract call(request: AiRequest): Promise<AiResult>;
}
