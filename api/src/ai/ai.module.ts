import { Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { AiProvider } from './ai.provider.js';
import { FakeProvider } from './fake.provider.js';
import { OpenRouterProvider } from './openrouter.provider.js';
import { PromptRenderer } from './prompt.renderer.js';
import { loadTemplates } from './prompt.templates.js';

@Module({
  providers: [
    {
      provide: AiProvider,
      useFactory: (config: AppConfig) => createAiProvider(config),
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
 * AI-001: chosen once, at startup. A missing or unknown AI_PROVIDER, or a missing
 * OPENROUTER_API_KEY / OPENROUTER_MODEL with openrouter, never gets here: loadConfig
 * refuses it.
 */
export function createAiProvider(config: AppConfig): AiProvider {
  const { provider, openRouterApiKey, openRouterModel } = config.ai;
  switch (provider) {
    case 'fake':
      return new FakeProvider();
    case 'openrouter':
      if (openRouterApiKey === undefined || openRouterModel === undefined) {
        // Names the variables, never their values (AI-003).
        throw new Error(
          'AI_PROVIDER=openrouter needs OPENROUTER_API_KEY and OPENROUTER_MODEL.',
        );
      }
      return new OpenRouterProvider({
        apiKey: openRouterApiKey,
        model: openRouterModel,
        timeoutMs: config.constants.AI_TIMEOUT_MS,
      });
  }
}
