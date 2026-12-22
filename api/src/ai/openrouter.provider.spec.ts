import { codePointLength } from '../common/text.js';
import {
  AiCreditError,
  AiError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from './ai.errors.js';
import type { AiRequest } from './ai.provider.js';
import {
  type Fetch,
  OPENROUTER_URL,
  OpenRouterProvider,
  withoutFence,
} from './openrouter.provider.js';

const API_KEY = 'sk-or-test-secret-key';
const MODEL = 'test/requested-model';
const TIMEOUT_MS = 30000;

const investigation: AiRequest = {
  phase: 'INVESTIGATION',
  system: 'system prompt',
  user: '<player>I open the drawer</player>',
  allowedIds: ['search_drawer', 'open_door'],
  nullAllowed: true,
  isFinalTurn: false,
};
const finalResolution: AiRequest = {
  phase: 'RESOLUTION',
  system: 'resolution prompt',
  user: '<player>I rest my case</player>',
  allowedIds: ['convicted', 'acquitted'],
  nullAllowed: false,
  isFinalTurn: true,
};

const investigationAnswer = {
  action: 'search_drawer',
  new_condition: null,
  removed_condition: null,
  narration: 'The drawer slides open.',
};

/** A 200 from OpenRouter, with the content the model wrote. */
function completion(
  content: unknown,
  overrides: Record<string, unknown> = {},
  choice: Record<string, unknown> = {},
) {
  return {
    id: 'gen-1',
    model: 'provider/answering-model',
    choices: [
      {
        finish_reason: 'stop',
        message: { role: 'assistant', content, refusal: null },
        ...choice,
      },
    ],
    usage: { prompt_tokens: 1200, completion_tokens: 80, cost: 0.00042 },
    ...overrides,
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** A clock that moves 25 ms each time it is read. */
function clock() {
  let t = 1000;
  return () => (t += 25);
}

function setup(respond: Fetch) {
  const fetchFn = vi.fn<Fetch>(respond);
  const provider = new OpenRouterProvider(
    { apiKey: API_KEY, model: MODEL, timeoutMs: TIMEOUT_MS },
    fetchFn,
    clock(),
  );
  return { provider, fetchFn };
}

function sentBody(fetchFn: ReturnType<typeof setup>['fetchFn']) {
  const init = fetchFn.mock.calls[0][1];
  return JSON.parse(init.body as string) as Record<string, any>;
}

async function failure(promise: Promise<unknown>): Promise<AiError> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AiError);
  return error as AiError;
}

const noAnswerUsage = {
  model: MODEL,
  tokensIn: null,
  tokensOut: null,
  costUsd: null,
  durationMs: 25,
};

describe('OpenRouterProvider', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('the request', () => {
    it('AI-003: sends the key only in the Authorization header, to OpenRouter', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      await provider.call(investigation);

      const [url, init] = fetchFn.mock.calls[0];
      expect(url).toBe(OPENROUTER_URL);
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual({
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      });
      expect(init.body).not.toContain(API_KEY);
    });

    it('AI-012: sends the system prompt and the player message, in that order', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      await provider.call(investigation);

      const body = sentBody(fetchFn);
      expect(body.model).toBe(MODEL);
      expect(body.messages).toEqual([
        { role: 'system', content: 'system prompt' },
        { role: 'user', content: '<player>I open the drawer</player>' },
      ]);
    });

    it('AI-040: asks for strict structured output from providers that keep no prompts', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      await provider.call(investigation);

      const body = sentBody(fetchFn);
      expect(body.response_format.type).toBe('json_schema');
      expect(body.response_format.json_schema.strict).toBe(true);
      expect(body.provider).toEqual({
        require_parameters: true,
        data_collection: 'deny',
      });
    });

    it('AI-041, AI-042: the investigation schema limits action to the ids of the turn, or null', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      await provider.call(investigation);

      const { schema } = sentBody(fetchFn).response_format.json_schema;
      expect(schema.required).toEqual([
        'action',
        'new_condition',
        'removed_condition',
        'narration',
      ]);
      expect(schema.additionalProperties).toBe(false);
      expect(schema.properties.action).toEqual({
        anyOf: [
          { type: 'string', enum: ['search_drawer', 'open_door'] },
          { type: 'null' },
        ],
      });
      expect(schema).not.toHaveProperty('$schema');
    });

    it('AI-041, AI-043: on a final turn, ending is one of the reachable ids, never null', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(
          json(
            completion(
              JSON.stringify({ ending: 'convicted', narration: 'Guilty.' }),
            ),
          ),
        ),
      );

      await provider.call(finalResolution);

      const { schema } = sentBody(fetchFn).response_format.json_schema;
      expect(schema.required).toEqual(['ending', 'narration']);
      expect(schema.properties.ending).toEqual({
        type: 'string',
        enum: ['convicted', 'acquitted'],
      });
    });

    it('AI-042: with no available action, null is the only id allowed', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(
          json(
            completion(
              JSON.stringify({ ...investigationAnswer, action: null }),
            ),
          ),
        ),
      );

      await provider.call({ ...investigation, allowedIds: [] });

      const { schema } = sentBody(fetchFn).response_format.json_schema;
      expect(schema.properties.action).toEqual({ type: 'null' });
    });
  });

  describe('an answer', () => {
    it('AI-002, AI-045: returns the parsed answer and the usage OpenRouter reported', async () => {
      const { provider } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      await expect(provider.call(investigation)).resolves.toEqual({
        answer: investigationAnswer,
        usage: {
          model: 'provider/answering-model',
          tokensIn: 1200,
          tokensOut: 80,
          costUsd: 0.00042,
          durationMs: 25,
        },
        // OPS-010, AI-051: for the call log and the server log of the engine.
        httpStatus: 200,
        answerLength: codePointLength(JSON.stringify(investigationAnswer)),
      });
    });

    it('AI-051: an unusable answer carries its length and status, never its text', async () => {
      const content = 'Not JSON at all: 🔍 the culprit is…';
      const { provider } = setup(() =>
        Promise.resolve(json(completion(content))),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
      expect(error.answerLength).toBe(codePointLength(content));
      expect(error.httpStatus).toBe(200);
      expect(error.message).not.toContain('culprit');
    });

    it('AI-045: never estimates what OpenRouter did not report', async () => {
      const { provider } = setup(() =>
        Promise.resolve(
          json(
            completion(JSON.stringify(investigationAnswer), {
              model: undefined,
              usage: undefined,
            }),
          ),
        ),
      );

      const { usage } = await provider.call(investigation);

      expect(usage).toEqual({
        model: MODEL,
        tokensIn: null,
        tokensOut: null,
        costUsd: null,
        durationMs: 25,
      });
    });

    it('AI-044: tolerates one surrounding json code fence', async () => {
      const fenced =
        '```json\n' + JSON.stringify(investigationAnswer) + '\n```';
      const { provider } = setup(() =>
        Promise.resolve(json(completion(fenced))),
      );

      const { answer } = await provider.call(investigation);

      expect(answer).toEqual(investigationAnswer);
    });

    it('AI-002: returns a valid answer with an id of another turn, for the engine to refuse', async () => {
      const otherId = { ...investigationAnswer, action: 'not_sent_this_turn' };
      const { provider } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(otherId)))),
      );

      const { answer } = await provider.call(investigation);

      expect(answer).toEqual(otherId);
    });
  });

  describe('an unusable answer', () => {
    const usage = {
      model: 'provider/answering-model',
      tokensIn: 1200,
      tokensOut: 80,
      costUsd: 0.00042,
      durationMs: 25,
    };

    it.each([
      ['not JSON', 'The drawer slides open.'],
      ['JSON after some text', `Here: ${JSON.stringify(investigationAnswer)}`],
      [
        'two code fences',
        '```json\n{}\n```\n```json\n' +
          JSON.stringify(investigationAnswer) +
          '\n```',
      ],
    ])('AI-044: %s', async (_name, content) => {
      const { provider } = setup(() =>
        Promise.resolve(json(completion(content))),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
      expect(error.usage).toEqual(usage);
      expect(error.httpStatus).toBe(200);
    });

    it.each([
      ['a missing key', { action: null, narration: 'x', new_condition: null }],
      ['an extra key', { ...investigationAnswer, mood: 'calm' }],
      ['a wrong type', { ...investigationAnswer, narration: 42 }],
      ['an array', [investigationAnswer]],
    ])('ENG-030: valid JSON with %s', async (_name, answer) => {
      const { provider } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(answer)))),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
      expect(error.usage).toEqual(usage);
    });

    it('ENG-030: an investigation answer to a resolution turn', async () => {
      const { provider } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      const error = await failure(provider.call(finalResolution));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
    });

    it.each([
      ['empty content', completion('')],
      ['blank content', completion('  \n ')],
      ['null content', completion(null)],
      [
        'a refusal',
        completion(
          null,
          {},
          { finish_reason: 'content_filter', message: { refusal: 'No.' } },
        ),
      ],
      [
        'a refusal next to a content',
        completion(
          JSON.stringify(investigationAnswer),
          {},
          {
            message: {
              content: JSON.stringify(investigationAnswer),
              refusal: 'No.',
            },
          },
        ),
      ],
      [
        'an answer cut short',
        completion('{"action": null, "narr', {}, { finish_reason: 'length' }),
      ],
      [
        'a valid JSON cut short by the length limit',
        completion(
          JSON.stringify(investigationAnswer),
          {},
          {
            finish_reason: 'length',
          },
        ),
      ],
      [
        'a choice that failed',
        completion(
          JSON.stringify(investigationAnswer),
          {},
          {
            finish_reason: 'error',
            error: { code: 502, message: 'provider error' },
          },
        ),
      ],
      [
        'a choice that carries an error',
        completion(
          JSON.stringify(investigationAnswer),
          {},
          {
            error: { code: 502, message: 'provider error' },
          },
        ),
      ],
      ['no choice', completion('', { choices: [] })],
    ])('3.4: an HTTP 200 with %s', async (_name, body) => {
      const { provider } = setup(() => Promise.resolve(json(body)));

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
      expect(error.httpStatus).toBe(200);
    });

    it('3.4: an HTTP 200 whose body is not JSON', async () => {
      const { provider } = setup(() =>
        Promise.resolve(new Response('<html>oops</html>', { status: 200 })),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnusableAnswerError);
      expect(error.usage).toEqual(noAnswerUsage);
    });
  });

  describe('a failure', () => {
    it.each([
      [408, AiTimeoutError],
      [402, AiCreditError],
      [429, AiUnavailableError],
      [500, AiUnavailableError],
      [502, AiUnavailableError],
      [503, AiUnavailableError],
      [504, AiUnavailableError],
    ])('3.4: HTTP %i is %O', async (status, kind) => {
      const { provider } = setup(() =>
        Promise.resolve(
          json({ error: { code: status, message: 'provider text' } }, status),
        ),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(kind);
      expect(error.httpStatus).toBe(status);
      expect(error.usage).toEqual(noAnswerUsage);
    });

    it.each([400, 401, 403, 404, 413, 422])(
      'AI-050: HTTP %i is unavailable, with its status for the log',
      async (status) => {
        const { provider } = setup(() =>
          Promise.resolve(json({ error: { code: status } }, status)),
        );

        const error = await failure(provider.call(investigation));

        expect(error).toBeInstanceOf(AiUnavailableError);
        expect(error.httpStatus).toBe(status);
      },
    );

    it.each([
      [402, AiCreditError],
      [408, AiTimeoutError],
      [503, AiUnavailableError],
      [403, AiUnavailableError],
    ])(
      '3.4, AI-050: an HTTP 200 carrying error %i is %O, logged with that code',
      async (code, kind) => {
        const { provider } = setup(() =>
          Promise.resolve(json({ error: { code, message: 'provider text' } })),
        );

        const error = await failure(provider.call(investigation));

        expect(error).toBeInstanceOf(kind);
        expect(error.httpStatus).toBe(code);
      },
    );

    it('AI-050: an HTTP 200 carrying an error without a code is unavailable', async () => {
      const { provider } = setup(() =>
        Promise.resolve(json({ error: { message: 'provider text' } })),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnavailableError);
      expect(error.httpStatus).toBe(200);
    });

    it('AI-050: a request that cannot be built is a bug of ours, not a network failure', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json(completion(JSON.stringify(investigationAnswer)))),
      );

      const error = await provider
        .call({ ...finalResolution, allowedIds: [] })
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(AiError);
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it('3.4: a network failure is unavailable, with no usage', async () => {
      const { provider } = setup(() =>
        Promise.reject(new TypeError('fetch failed')),
      );

      const error = await failure(provider.call(investigation));

      expect(error).toBeInstanceOf(AiUnavailableError);
      expect(error.httpStatus).toBeUndefined();
      expect(error.usage).toEqual(noAnswerUsage);
    });

    it('3.4: no answer within AI_TIMEOUT_MS is a timeout', async () => {
      vi.useFakeTimers();
      const { provider, fetchFn } = setup(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      );

      const call = failure(provider.call(investigation));
      await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
      expect(fetchFn.mock.calls[0][1].signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const error = await call;

      expect(error).toBeInstanceOf(AiTimeoutError);
      expect(error.usage).toEqual(noAnswerUsage);
    });

    it('3.4: a body that does not arrive in time is a timeout too', async () => {
      vi.useFakeTimers();
      const { provider } = setup((_url, init) => {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"choices": ['));
            init.signal?.addEventListener('abort', () =>
              controller.error(new DOMException('aborted', 'AbortError')),
            );
          },
        });
        return Promise.resolve(new Response(body, { status: 200 }));
      });

      const call = failure(provider.call(investigation));
      await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
      const error = await call;

      expect(error).toBeInstanceOf(AiTimeoutError);
    });

    it('AI-004: makes one attempt, never a retry', async () => {
      const { provider, fetchFn } = setup(() =>
        Promise.resolve(json({ error: { code: 503 } }, 503)),
      );

      await failure(provider.call(investigation));

      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it('AI-003, AI-051: no error carries the key, the prompt, the player text or the provider text', async () => {
      const secrets = [
        API_KEY,
        'system prompt',
        'I open the drawer',
        'provider text',
        'The drawer slides open.',
      ];
      const responses: (() => Promise<Response>)[] = [
        () =>
          Promise.resolve(
            json({ error: { code: 401, message: 'provider text' } }, 401),
          ),
        () =>
          Promise.resolve(
            json({ error: { code: 402, message: 'provider text' } }),
          ),
        () => Promise.resolve(json(completion('The drawer slides open.'))),
        () => Promise.reject(new Error(`provider text ${API_KEY}`)),
      ];

      for (const respond of responses) {
        const { provider } = setup(respond);
        const error = await failure(provider.call(investigation));
        const shown = `${error.message} ${error.stack} ${JSON.stringify(error)}`;
        for (const secret of secrets) {
          expect(shown).not.toContain(secret);
        }
      }
    });
  });
});

describe('withoutFence', () => {
  it.each([
    ['```json\n{"a":1}\n```', '{"a":1}'],
    ['```\n{"a":1}\n```', '{"a":1}'],
    ['  ```JSON\r\n{"a":1}\r\n```  ', '{"a":1}'],
    ['{"a":1}', '{"a":1}'],
  ])('AI-044: %j gives %j', (content, expected) => {
    expect(withoutFence(content)).toBe(expected);
  });
});
