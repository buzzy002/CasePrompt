import {
  AiCreditError,
  AiError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from './ai.errors.js';
import type { AiRequest, AiUsage } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';

const investigation: AiRequest = {
  phase: 'INVESTIGATION',
  system: 'system prompt',
  user: '<player>I look around</player>',
  allowedIds: ['search_drawer', 'open_door'],
  nullAllowed: true,
  isFinalTurn: false,
};
const resolution: AiRequest = {
  ...investigation,
  phase: 'RESOLUTION',
  allowedIds: ['doubt', 'convicted', 'acquitted'],
};
const finalTurn: AiRequest = {
  ...resolution,
  nullAllowed: false,
  isFinalTurn: true,
};

const noAnswerUsage: AiUsage = {
  model: 'fake',
  tokensIn: null,
  tokensOut: null,
  costUsd: null,
  durationMs: 12,
};

describe('FakeProvider', () => {
  let provider: FakeProvider;

  beforeEach(() => {
    provider = new FakeProvider();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('AI-061: by default, only narrates in the investigation', async () => {
    const { answer } = await provider.call(investigation);

    expect(answer).toEqual({
      action: null,
      new_condition: null,
      removed_condition: null,
      narration: 'You look around in silence. Nothing seems to have moved.',
    });
  });

  it('AI-061: by default, chooses no ending in the resolution', async () => {
    const { answer } = await provider.call(resolution);

    expect(answer).toEqual({
      ending: null,
      narration: 'The judge listens without a word.',
    });
  });

  it('AI-061: on a final turn, picks the first ending in ascending order of id', async () => {
    const { answer } = await provider.call(finalTurn);

    expect(answer).toEqual({
      ending: 'acquitted',
      narration: 'The judge listens without a word.',
    });
  });

  it('AI-061: orders ids by code point, not alphabetically', async () => {
    const { answer } = await provider.call({
      ...finalTurn,
      allowedIds: ['a_b', 'ab', 'a1'],
    });

    // "1" < "_" < "b" in code points.
    expect(answer).toMatchObject({ ending: 'a1' });
  });

  it('AI-061: picking an ending leaves the request unchanged', async () => {
    const allowedIds = ['doubt', 'acquitted'];

    await provider.call({ ...finalTurn, allowedIds });

    expect(allowedIds).toEqual(['doubt', 'acquitted']);
  });

  it('AI-061: reports the model "fake", zero tokens and a cost of 0', async () => {
    const { usage } = await provider.call(investigation);

    expect(usage).toMatchObject({
      model: 'fake',
      tokensIn: 0,
      tokensOut: 0,
      costUsd: 0,
    });
  });

  it('AI-060: makes no network call and is deterministic', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const first = await provider.call(investigation);
    const second = await provider.call(investigation);

    expect(second).toEqual(first);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AI-062: uses queued results in order, then the defaults', async () => {
    const error = new AiTimeoutError(noAnswerUsage);
    provider.queue({ action: 'open_door' });
    provider.queue(error);
    provider.queue({ action: 'search_drawer' });

    expect((await provider.call(investigation)).answer).toEqual({
      action: 'open_door',
    });
    await expect(provider.call(investigation)).rejects.toBe(error);
    expect((await provider.call(investigation)).answer).toEqual({
      action: 'search_drawer',
    });
    expect((await provider.call(investigation)).answer).toMatchObject({
      action: null,
    });
  });

  it.each([
    ['an id that was not sent', { action: 'unknown', narration: 'x' }],
    ['missing keys', {}],
    ['a string', 'not an object'],
    ['null', null],
  ])('AI-062: returns a queued answer as it is: %s', async (_, queued) => {
    provider.queue(queued);

    expect((await provider.call(investigation)).answer).toEqual(queued);
  });

  it.each([
    AiTimeoutError,
    AiUnavailableError,
    AiCreditError,
    AiUnusableAnswerError,
  ])('AI-062: throws a queued failure: %o', async (Failure) => {
    provider.queue(new Failure(noAnswerUsage));

    await expect(provider.call(investigation)).rejects.toBeInstanceOf(Failure);
  });
});

describe('AI errors', () => {
  it.each([
    [AiTimeoutError, 'AiTimeoutError'],
    [AiUnavailableError, 'AiUnavailableError'],
    [AiCreditError, 'AiCreditError'],
    [AiUnusableAnswerError, 'AiUnusableAnswerError'],
  ])(
    'AI-002: %o carries the usage and the provider status',
    (Failure, name) => {
      const error = new Failure(noAnswerUsage, 503);

      expect(error).toBeInstanceOf(AiError);
      expect(error.name).toBe(name);
      expect(error.usage).toEqual(noAnswerUsage);
      expect(error.httpStatus).toBe(503);
      expect(new Failure(noAnswerUsage).httpStatus).toBeUndefined();
    },
  );
});
