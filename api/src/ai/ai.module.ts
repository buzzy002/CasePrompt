import { Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';
import { PromptRenderer } from './prompt.renderer.js';
import { loadTemplates } from './prompt.templates.js';

@Module({
  providers: [
    {
      provide: AiProvider,
      useFactory: (config: AppConfig) => createAiProvider(config.ai.provider),
      inject: [AppConfig],
    },
    {
      // AI-011: the templates are read and checked once, at startup.
      provide: PromptRenderer,
      useFactory: (config: AppConfig) =>
        new PromptRenderer(loadTemplates(), config.constants),
      inject: [AppConfig],
    },
  ],
  exports: [AiProvider, PromptRenderer],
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
