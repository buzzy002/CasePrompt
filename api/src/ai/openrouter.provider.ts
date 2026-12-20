import { codePointLength } from '../common/text.js';
import {
  buildJsonSchema,
  investigationAnswerSchema,
  resolutionAnswerSchema,
} from '../engine/answer.schemas.js';
import {
  AiCreditError,
  AiError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from './ai.errors.js';
import {
  AiProvider,
  type AiRequest,
  type AiResult,
  type AiUsage,
} from './ai.provider.js';

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface OpenRouterSettings {
  /** OPENROUTER_API_KEY: never written in an error, a log or a response (AI-003). */
  readonly apiKey: string;
  /** OPENROUTER_MODEL: the model requested on every call. */
  readonly model: string;
  /** AI_TIMEOUT_MS (section 0.1). */
  readonly timeoutMs: number;
}

/** What the provider needs from `fetch`, so tests can replace it. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * The real model, through OpenRouter (AI-001). One attempt per call, never a retry
 * (AI-004).
 *
 * It writes nothing to the server log: the prompt, the model's answer and the provider's
 * error body contain the player's texts (AI-051). The errors it throws carry only the
 * usage and the HTTP status, for the call log the engine writes (AI-002, OPS-010).
 */
export class OpenRouterProvider extends AiProvider {
  constructor(
    private readonly settings: OpenRouterSettings,
    private readonly fetchFn: Fetch = (url, init) => fetch(url, init),
    private readonly now: () => number = () => performance.now(),
  ) {
    super();
  }

  async call(request: AiRequest): Promise<AiResult> {
    // Built before the call: an error here is a bug of ours, never a network failure, so
    // it is thrown as it is (AI-050).
    const body = JSON.stringify(this.body(request));
    const startedAt = this.now();
    const controller = new AbortController();
    // 3.4: the whole answer, body included, must arrive within AI_TIMEOUT_MS.
    const timer = setTimeout(() => controller.abort(), this.settings.timeoutMs);
    try {
      let response: Response;
      let text: string;
      try {
        response = await this.fetchFn(OPENROUTER_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.settings.apiKey}`,
            'Content-Type': 'application/json',
          },
          body,
          signal: controller.signal,
        });
        if (!response.ok) {
          // AI-051: the error body is never read, so it cannot be logged or sent on.
          await response.body?.cancel().catch(() => undefined);
          throw this.failureFor(response.status, this.noAnswer(startedAt));
        }
        text = await response.text();
      } catch (error) {
        if (error instanceof AiError) {
          throw error;
        }
        // 3.4: no complete answer in time, or the network failed.
        const usage = this.noAnswer(startedAt);
        throw controller.signal.aborted
          ? new AiTimeoutError(usage)
          : new AiUnavailableError(usage);
      }
      return this.answer(text, response.status, startedAt, request);
    } finally {
      clearTimeout(timer);
    }
  }

  /** The request body: AI-040, AI-041. */
  private body(request: AiRequest) {
    // The keyword `$schema` describes the JSON Schema itself, it constrains nothing.
    // Some providers refuse unknown keywords in strict mode, so it is left out.
    const { $schema: _dialect, ...schema } = buildJsonSchema(
      request.phase,
      request.allowedIds,
      request.nullAllowed,
    );
    return {
      model: this.settings.model,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.user },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name:
            request.phase === 'INVESTIGATION'
              ? 'investigation_answer'
              : 'resolution_answer',
          strict: true,
          schema,
        },
      },
      provider: { require_parameters: true, data_collection: 'deny' },
    };
  }

  /** An HTTP 200: reads the answer, or throws the failure it shows (3.4). */
  private answer(
    text: string,
    status: number,
    startedAt: number,
    request: AiRequest,
  ): AiResult {
    const envelope = parseJson(text);
    const usage = this.usageOf(envelope, startedAt);
    const unusable = () => new AiUnusableAnswerError(usage, status);
    if (!isRecord(envelope)) {
      throw unusable();
    }
    // OpenRouter may answer 200 with an error in place of choices: its code is the HTTP
    // status it stands for, and the one the call log keeps (AI-050).
    if (isRecord(envelope.error)) {
      const code = envelope.error.code;
      throw Number.isInteger(code)
        ? this.failureFor(code as number, usage)
        : new AiUnavailableError(usage, status);
    }
    const choice = Array.isArray(envelope.choices)
      ? envelope.choices[0]
      : undefined;
    if (!isRecord(choice) || !isRecord(choice.message)) {
      throw unusable();
    }
    const { content, refusal } = choice.message;
    // AI-051: the length of the model's answer is the only thing the log may keep of it.
    const answerLength =
      typeof content === 'string' ? codePointLength(content) : undefined;
    const unusableAnswer = () =>
      new AiUnusableAnswerError(usage, status, answerLength);
    // 3.4: cut short (finish_reason other than stop, `error` included), a refusal, or an
    // empty content.
    if (
      choice.finish_reason !== 'stop' ||
      choice.error !== undefined ||
      (typeof refusal === 'string' && refusal.trim() !== '') ||
      typeof content !== 'string' ||
      content.trim() === ''
    ) {
      throw unusableAnswer();
    }
    const answer = parseJson(withoutFence(content));
    // AI-002, ENG-030: valid JSON with the shape of the phase. The ids and every other
    // rule of the turn are checked by the engine.
    const schema =
      request.phase === 'INVESTIGATION'
        ? investigationAnswerSchema
        : resolutionAnswerSchema;
    if (answer === NOT_JSON || !schema.safeParse(answer).success) {
      throw unusableAnswer();
    }
    return { answer, usage, httpStatus: status, answerLength };
  }

  /** The table of 3.4, and AI-050 for every other status. */
  private failureFor(status: number, usage: AiUsage): AiError {
    if (status === 408) {
      return new AiTimeoutError(usage, status);
    }
    if (status === 402) {
      return new AiCreditError(usage, status);
    }
    // 429 and 5xx: the provider is down. AI-050: any other status is a bug or a bad
    // configuration on our side, shown as unavailable too, with its status for the log.
    return new AiUnavailableError(usage, status);
  }

  /** AI-045: nothing was answered, so no tokens nor cost, and the model requested. */
  private noAnswer(startedAt: number): AiUsage {
    return {
      model: this.settings.model,
      tokensIn: null,
      tokensOut: null,
      costUsd: null,
      durationMs: this.elapsed(startedAt),
    };
  }

  /**
   * AI-045: as OpenRouter reports them, never estimated. OpenRouter always sends `usage`,
   * `cost` included, on a non-streaming call: its old `usage: { include: true }` option
   * is deprecated and has no effect. `cost` is in credits, and one credit is one US
   * dollar.
   */
  private usageOf(envelope: unknown, startedAt: number): AiUsage {
    const usage = isRecord(envelope) ? envelope.usage : undefined;
    const reported = isRecord(usage) ? usage : {};
    return {
      model:
        isRecord(envelope) &&
        typeof envelope.model === 'string' &&
        envelope.model !== ''
          ? envelope.model
          : this.settings.model,
      tokensIn: count(reported.prompt_tokens),
      tokensOut: count(reported.completion_tokens),
      costUsd: amount(reported.cost),
      durationMs: this.elapsed(startedAt),
    };
  }

  private elapsed(startedAt: number): number {
    return Math.max(0, Math.round(this.now() - startedAt));
  }
}

const NOT_JSON = Symbol('not JSON');

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return NOT_JSON;
  }
}

/**
 * AI-044: one Markdown code fence around the whole answer is removed (```json … ``` or
 * ``` … ```). Anything else is left as it is, and fails to parse if it is not JSON.
 */
export function withoutFence(content: string): string {
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n?```$/i.exec(
    content.trim(),
  );
  return fenced ? fenced[1] : content;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown): number | null {
  return Number.isSafeInteger(value) && (value as number) >= 0
    ? (value as number)
    : null;
}

function amount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}
