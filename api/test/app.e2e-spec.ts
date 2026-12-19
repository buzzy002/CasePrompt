import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Public } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { z } from 'zod';
import { AppModule } from '../src/app.module.js';
import { setUpApp } from '../src/app.setup.js';
import { AppException } from '../src/common/errors.js';
import { emptyBody } from '../src/common/validation.pipe.js';
import { text } from '../src/common/text.js';
import { AppConfig, loadConfig } from '../src/config/config.js';

const FRONT_URL = 'http://localhost:5173';

const bodySchema = z.strictObject({ name: text({ min: 1, max: 5 }) });
const querySchema = z.strictObject({ page: z.string().regex(/^\d+$/) });
const bigSchema = z.strictObject({ text: text({ max: 20000 }) });
const looseSchema = z.object({ name: z.string() });

/** Test-only routes: A1 itself has none. Public, so SEC-007 lets them through. */
@Public()
@Controller('test')
class TestController {
  constructor(private readonly config: AppConfig) {}

  @Post('body')
  body(@Body({ schema: bodySchema }) body: z.output<typeof bodySchema>) {
    return body;
  }

  @Post('no-body')
  noBody(@Body({ schema: emptyBody }) _body: unknown) {
    return { ok: true };
  }

  @Post('big')
  big(@Body({ schema: bigSchema }) _body: unknown) {
    return { ok: true };
  }

  @Get('query')
  query(@Query({ schema: querySchema }) query: z.output<typeof querySchema>) {
    return query;
  }

  @Get('param/:id')
  param(@Param('id', { schema: z.string().regex(/^\d+$/) }) id: string) {
    return { id };
  }

  @Post('loose')
  loose(@Body({ schema: looseSchema }) body: unknown) {
    return body;
  }

  @Get('app-error')
  appError() {
    throw new AppException('GAME_FINISHED', 'This game is over.');
  }

  @Get('crash')
  crash() {
    throw new Error('secret internal detail');
  }

  @Get('config')
  readConfig() {
    return { playerTextMax: this.config.constants.PLAYER_TEXT_MAX };
  }
}

@Module({ controllers: [TestController] })
class TestModule {}

describe('API skeleton (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const config = loadConfig({
      JWT_SECRET: 'x'.repeat(32),
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/unused',
      AI_PROVIDER: 'fake',
      FRONT_URL,
      PLAYER_TEXT_MAX: '321',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(config), TestModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
      logger: false,
    });
    await setUpApp(app, config);
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  it('API-001: routes live under /api', async () => {
    await request(server()).post('/api/test/no-body').expect(201);
    const res = await request(server()).post('/test/no-body').expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('section 0.1: handlers read the injected configuration', async () => {
    const res = await request(server()).get('/api/test/config').expect(200);
    expect(res.body).toEqual({ playerTextMax: 321 });
  });

  it('API-003: a valid body reaches the handler, trimmed', async () => {
    const res = await request(server())
      .post('/api/test/body')
      .send({ name: '  🔍🔍  ' })
      .expect(201);
    expect(res.body).toEqual({ name: '🔍🔍' });
  });

  it('API-003: an unknown key gives VALIDATION_FAILED with details', async () => {
    const res = await request(server())
      .post('/api/test/body')
      .send({ name: 'Ann', extra: 1 })
      .expect(400);
    expect(res.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'Request validation failed.',
      details: [{ path: '', message: expect.any(String) }],
    });
  });

  it('API-003: a field that fails its schema gives its path', async () => {
    const res = await request(server())
      .post('/api/test/body')
      .send({ name: 'too long' })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.details).toEqual([
      { path: 'name', message: 'Must be at most 5 characters long.' },
    ]);
  });

  it('API-003: a missing body gives VALIDATION_FAILED', async () => {
    const res = await request(server()).post('/api/test/body').expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('API-003: query strings and URL parameters are validated', async () => {
    await request(server()).get('/api/test/query?page=2').expect(200);
    const bad = await request(server())
      .get('/api/test/query?page=x')
      .expect(400);
    expect(bad.body.details[0].path).toBe('page');
    const unknown = await request(server())
      .get('/api/test/query?page=2&sort=asc')
      .expect(400);
    expect(unknown.body.code).toBe('VALIDATION_FAILED');
    await request(server()).get('/api/test/param/12').expect(200);
    const badParam = await request(server())
      .get('/api/test/param/ab')
      .expect(400);
    expect(badParam.body.code).toBe('VALIDATION_FAILED');
  });

  it('API-003: a route with no body accepts an empty body or {}', async () => {
    await request(server()).post('/api/test/no-body').expect(201);
    await request(server())
      .post('/api/test/no-body')
      .set('Content-Type', 'application/json')
      .send('{}')
      .expect(201);
  });

  it('API-003: a route with no body rejects unknown fields', async () => {
    const res = await request(server())
      .post('/api/test/no-body')
      .send({ extra: 1 })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('API-003: malformed JSON gives 400 VALIDATION_FAILED', async () => {
    const res = await request(server())
      .post('/api/test/body')
      .set('Content-Type', 'application/json')
      .send('{"name": ')
      .expect(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
    });
  });

  it('API-003: a body over 16 kB gives 400 VALIDATION_FAILED', async () => {
    const res = await request(server())
      .post('/api/test/big')
      .send({ text: 'a'.repeat(17 * 1024) })
      .expect(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
    });
  });

  it('API-003: a body just under 16 kB is accepted', async () => {
    await request(server())
      .post('/api/test/big')
      .send({ text: 'a'.repeat(15 * 1024) })
      .expect(201);
  });

  it('API-003: an unknown path or method gives 404 NOT_FOUND', async () => {
    for (const res of [
      await request(server()).get('/api/nowhere'),
      await request(server()).delete('/api/test/body'),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'No route matches this request.',
      });
    }
  });

  it('A1: the default "hello" route is gone', async () => {
    for (const path of ['/', '/api']) {
      const res = await request(server()).get(path).expect(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
  });

  it('API-003: a URL with a bad percent-encoding gives VALIDATION_FAILED', async () => {
    const res = await request(server()).get('/api/test/param/%FF').expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('API-010: an AppException is sent in the API-010 shape', async () => {
    const res = await request(server()).get('/api/test/app-error').expect(409);
    expect(res.body).toEqual({
      statusCode: 409,
      code: 'GAME_FINISHED',
      message: 'This game is over.',
    });
  });

  it('API-011: an unexpected error gives 500 INTERNAL_ERROR with no internal detail', async () => {
    const res = await request(server()).get('/api/test/crash').expect(500);
    expect(res.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Internal server error.',
    });
    expect(res.text).not.toContain('secret internal detail');
    expect(res.text).not.toContain('at ');
  });

  it('API-003: a non-strict request schema is refused (500)', async () => {
    const res = await request(server())
      .post('/api/test/loose')
      .send({ name: 'Ann' })
      .expect(500);
    expect(res.body.code).toBe('INTERNAL_ERROR');
  });

  it('SEC-003: CORS allows only FRONT_URL', async () => {
    const allowed = await request(server())
      .options('/api/test/body')
      .set('Origin', FRONT_URL)
      .set('Access-Control-Request-Method', 'POST');
    expect(allowed.headers['access-control-allow-origin']).toBe(FRONT_URL);
    const other = await request(server())
      .options('/api/test/body')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    // The browser blocks the call: the allowed origin is never the caller's.
    expect(other.headers['access-control-allow-origin']).not.toBe(
      'https://evil.example',
    );
    expect(other.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('SEC-001: trust proxy is 1, never true', () => {
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBe(1);
  });
});
