import { Test } from '@nestjs/testing';
import { AiModule } from './ai.module.js';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';

describe('AiModule', () => {
  const start = () =>
    Test.createTestingModule({ imports: [AiModule] }).compile();

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('AI-001: AI_PROVIDER=fake provides the FakeProvider', async () => {
    vi.stubEnv('AI_PROVIDER', 'fake');

    const module = await start();

    expect(module.get(AiProvider)).toBeInstanceOf(FakeProvider);
  });

  it.each([undefined, '', '   ', 'Fake', 'gpt'])(
    'AI-001: refuses to start when AI_PROVIDER is %j, without falling back to fake',
    async (value) => {
      vi.stubEnv('AI_PROVIDER', value);

      await expect(start()).rejects.toThrow(
        /AI_PROVIDER is missing or unknown/,
      );
    },
  );

  it('AI-001: refuses to start with openrouter until E7 adds it', async () => {
    vi.stubEnv('AI_PROVIDER', 'openrouter');

    await expect(start()).rejects.toThrow(/not implemented, see E7/);
  });
});
