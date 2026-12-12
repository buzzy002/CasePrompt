// Loads api/.env into the environment before anything reads it (SEC-004).
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setUpApp } from './app.setup.js';
import { AppConfig, ConfigError, loadConfig } from './config/config.js';

function readConfig(): AppConfig {
  try {
    return loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      // Section 0.1, SEC-004: refuse to start, naming the variables (never their values).
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

async function bootstrap() {
  const config = readConfig();
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot(config),
    { bodyParser: false },
  );
  await setUpApp(app, config);
  await app.listen(config.port);
}
await bootstrap();
