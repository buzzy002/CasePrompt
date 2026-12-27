import {
  AiProvider,
  type AiRequest,
  type AiResult,
  type AiUsage,
} from './ai.provider.js';
import { AiError } from './ai.errors.js';

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** AI-061: the fixed narration of each phase. */
export const FAKE_INVESTIGATION_NARRATION =
  'You look around in silence. Nothing seems to have moved.';
export const FAKE_RESOLUTION_NARRATION = 'The judge listens without a word.';

/** AI-061: the model name reported when AI_PROVIDER=fake. */
export const FAKE_MODEL = 'fake';

/** AI-061: the duration is 0 too, so the same calls always give the same results (AI-060). */
const FAKE_USAGE: Readonly<AiUsage> = {
  model: FAKE_MODEL,
  tokensIn: 0,
  tokensOut: 0,
  costUsd: 0,
  durationMs: 0,
};

/** Never calls the network and is deterministic (AI-060). For development and tests. */
export class FakeProvider extends AiProvider {
  private readonly queued: (JsonValue | AiError)[] = [];

  /**
   * AI-062, for tests: scripts the result of the next call without one. An answer is
   * returned as it is, even when it breaks the schema or a rule of the turn, so the
   * engine's own validation can be tested. An error is thrown.
   */
  queue(result: JsonValue | AiError): void {
    this.queued.push(result);
  }

  call(request: AiRequest): Promise<AiResult> {
    const result = this.queued.shift();
    if (result instanceof AiError) {
      return Promise.reject(result);
    }
    // Only undefined means an empty queue: null is an answer a test may script.
    const answer = result === undefined ? defaultAnswer(request) : result;
    return Promise.resolve({ answer, usage: { ...FAKE_USAGE } });
  }
}

/** AI-061. */
function defaultAnswer(request: AiRequest): JsonValue {
  if (request.phase === 'INVESTIGATION') {
    return {
      action: null,
      new_condition: null,
      removed_condition: null,
      narration: FAKE_INVESTIGATION_NARRATION,
    };
  }
  return {
    ending: request.isFinalTurn ? firstId(request.allowedIds) : null,
    narration: FAKE_RESOLUTION_NARRATION,
  };
}

/** The default sort is in code-point order here: ids are ASCII (CASE-011). */
function firstId(ids: string[]): string | null {
  return ids.toSorted()[0] ?? null;
}
