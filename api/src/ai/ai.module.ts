import { Module } from '@nestjs/common';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';

@Module({
  providers: [
    {
      provide: AiProvider,
      useFactory: () => createAiProvider(readAiProviderName()),
    },
  ],
  exports: [AiProvider],
})
export class AiModule {}

/**
 * AI-001: chosen once, at startup. A missing or unknown value stops the API: falling back
 * to the fake provider would go unnoticed in production.
 */
function createAiProvider(name: string | undefined): AiProvider {
  switch (name) {
    case 'fake':
      return new FakeProvider();
    case 'openrouter':
      // TODO(E7): OpenRouterProvider, with OPENROUTER_API_KEY and OPENROUTER_MODEL.
      throw new Error('AI_PROVIDER=openrouter is not implemented, see E7.');
    default:
      throw new Error(
        'AI_PROVIDER is missing or unknown: set it to fake or openrouter (see api/.env.example).',
      );
  }
}

// TODO(A1): read it from the config module, the only one allowed to read the environment
// (section 0.1).
function readAiProviderName(): string | undefined {
  return process.env['AI_PROVIDER']?.trim();
}
