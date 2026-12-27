// End-to-end tests of step B7: GET /api/health (5.4, OPS-034), with the real database and
// with one that refuses connections. They write no row.
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setUpApp } from '../src/app.setup.js';
import { currentEnvironment, loadConfig } from '../src/config/config.js';
import { testConfig } from './factories/index.js';

describe('GET /api/health (e2e)', () => {
  let app: NestExpressApplication | undefined;

  async function createApp(databaseUrl: string) {
    const config = loadConfig({
      ...currentEnvironment(),
      JWT_SECRET: 'x'.repeat(32),
      AI_PROVIDER: 'fake',
      DATABASE_URL: databaseUrl,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(config)],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
      logger: false,
    });
    await setUpApp(app, config);
    return app;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('OPS-034: 200 { status: "ok" } without a token when the database answers', async () => {
    const { databaseUrl } = testConfig();
    const res = await request((await createApp(databaseUrl)).getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('OPS-034, API-010: 503 SERVICE_UNAVAILABLE when the database is unreachable', async () => {
    // Port 1 refuses connections. The password must not appear in the answer.
    const url = 'postgresql://user:hidden-password@127.0.0.1:1/none';
    const res = await request((await createApp(url)).getHttpServer())
      .get('/api/health')
      .expect(503);
    expect(res.body).toEqual({
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'The database is unreachable.',
    });
  });
});
