import type { AiUsage } from './ai.provider.js';

/**
 * Base of the four typed failures of a model call (AI-002, section 3.4).
 *
 * Messages are fixed and the constructor takes no text, so a provider's body, a prompt,
 * a model's answer or the API key cannot end up in an error (AI-003, AI-051).
 */
export abstract class AiError extends Error {
  constructor(
    message: string,
    /** The usage known when the call failed, for the call log (AI-002). */
    readonly usage: AiUsage,
    /** The provider's HTTP status, when it answered with one (AI-050). */
    readonly httpStatus?: number,
    /** The length of the model's raw answer, when there was one (AI-051). */
    readonly answerLength?: number,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** No complete answer in time. */
export class AiTimeoutError extends AiError {
  constructor(usage: AiUsage, httpStatus?: number, answerLength?: number) {
    super('The AI provider timed out.', usage, httpStatus, answerLength);
  }
}

/** The provider is down or unreachable, or refused our request (AI-050). */
export class AiUnavailableError extends AiError {
  constructor(usage: AiUsage, httpStatus?: number, answerLength?: number) {
    super('The AI provider is unavailable.', usage, httpStatus, answerLength);
  }
}

/** The provider's credit is exhausted. */
export class AiCreditError extends AiError {
  constructor(usage: AiUsage, httpStatus?: number, answerLength?: number) {
    super(
      'The AI provider has no credit left.',
      usage,
      httpStatus,
      answerLength,
    );
  }
}

/** The model answered, but not with something the game can use. */
export class AiUnusableAnswerError extends AiError {
  constructor(usage: AiUsage, httpStatus?: number, answerLength?: number) {
    super(
      'The model gave an unusable answer.',
      usage,
      httpStatus,
      answerLength,
    );
  }
}
