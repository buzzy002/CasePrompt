import { Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';

@Module({
  providers: [
    {
      provide: AiProvider,
      useFactory: (config: AppConfig) => createAiProvider(config.ai.provider),
      inject: [AppConfig],
    },
  ],
  exports: [AiProvider],
})
export class AiModule {}

/**
 * AI-001: chosen once, at startup. A missing or unknown AI_PROVIDER never gets here:
 * loadConfig refuses it.
 */
function createAiProvider(name: AppConfig['ai']['provider']): AiProvider {
  switch (name) {
    case 'fake':
      return new FakeProvider();
    case 'openrouter':
      // TODO(E7): OpenRouterProvider, with config.ai.openRouterApiKey and openRouterModel.
      throw new Error('AI_PROVIDER=openrouter is not implemented, see E7.');
  }
}
