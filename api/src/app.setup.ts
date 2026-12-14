import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { AppException } from './common/errors.js';
import { AppConfig } from './config/config.js';

/** API-003: larger bodies give 400 VALIDATION_FAILED. */
export const BODY_LIMIT = '16kb';

/**
 * Settings of the HTTP layer, shared by main.ts and the end-to-end tests, then
 * `app.init()`. The app MUST be created with `bodyParser: false`, so the only
 * parser is the one below.
 */
export async function setUpApp(
  app: NestExpressApplication,
  config: AppConfig,
): Promise<void> {
  // API-001: every route starts with /api.
  app.setGlobalPrefix('api');
  // SEC-001: exactly one reverse proxy; never `true`, or clients could forge
  // X-Forwarded-For and escape the rate limits of API-012.
  app.set('trust proxy', 1);
  // SEC-003: CORS allows only the origin in FRONT_URL (none when it is unset).
  app.enableCors({ origin: config.frontUrl ?? false });
  // API-001, API-003: JSON bodies only, at most 16 kB.
  app.useBodyParser('json', { limit: BODY_LIMIT });

  await app.init();

  // API-003: Nest answers unmatched paths under /api; this answers the others
  // (outside the prefix) with the same 404 NOT_FOUND, registered last.
  app.use((_req: Request, res: Response) => {
    const body = new AppException(
      'NOT_FOUND',
      'No route matches this request.',
    ).toBody();
    res.status(body.statusCode).json(body);
  });
}
