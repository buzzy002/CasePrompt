import { DynamicModule, Global, Module } from '@nestjs/common';
import { AppConfig } from './config.js';

/**
 * Provides the AppConfig parsed at startup to every module (section 0.1).
 * Inject AppConfig; never read process.env elsewhere.
 */
@Global()
@Module({})
export class ConfigModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: ConfigModule,
      providers: [{ provide: AppConfig, useValue: config }],
      exports: [AppConfig],
    };
  }
}
