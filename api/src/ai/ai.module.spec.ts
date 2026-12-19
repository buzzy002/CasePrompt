import { Test } from '@nestjs/testing';
import { loadConfig } from '../config/config.js';
import { ConfigModule } from '../config/config.module.js';
import { AiModule } from './ai.module.js';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';
import { PromptRenderer } from './prompt.renderer.js';

// A missing or unknown AI_PROVIDER is refused by loadConfig: see config.spec.ts.
describe('AiModule', () => {
  const start = (env: Record<string, string>) => {
    const config = loadConfig({
      JWT_SECRET: 'x'.repeat(32),
      DATABASE_URL: 'postgresql://unused',
      ...env,
    });
    return Test.createTestingModule({
      imports: [ConfigModule.forRoot(config), AiModule],
    }).compile();
  };

  it('AI-001: AI_PROVIDER=fake provides the FakeProvider', async () => {
    const module = await start({ AI_PROVIDER: 'fake' });

    expect(module.get(AiProvider)).toBeInstanceOf(FakeProvider);
  });

  it('AI-011: provides the PromptRenderer, with the templates checked', async () => {
    const module = await start({ AI_PROVIDER: 'fake' });

    expect(module.get(PromptRenderer)).toBeInstanceOf(PromptRenderer);
  });

  it('AI-001: refuses to start with openrouter until E7 adds it', async () => {
    await expect(
      start({
        AI_PROVIDER: 'openrouter',
        OPENROUTER_API_KEY: 'test-key',
        OPENROUTER_MODEL: 'test/model',
      }),
    ).rejects.toThrow(/not implemented, see E7/);
  });
});
