import { HttpException, NotFoundException } from '@nestjs/common';
import { AppException, ERROR_STATUS } from './errors.js';
import { toErrorBody } from './http-exception.filter.js';

describe('AppException', () => {
  it('API-011: lists exactly the codes of the spec, with their status', () => {
    expect(ERROR_STATUS).toEqual({
      VALIDATION_FAILED: 400,
      UNAUTHENTICATED: 401,
      INVALID_CREDENTIALS: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      EMAIL_TAKEN: 409,
      GAME_FINISHED: 409,
      WRONG_PHASE: 409,
      TURN_IN_PROGRESS: 409,
      GAME_BLOCKED: 409,
      ALREADY_ON_PLAN: 409,
      INVALID_DISCOUNT_CODE: 400,
      QUOTA_EXHAUSTED: 429,
      TOO_MANY_REQUESTS: 429,
      AI_UNUSABLE: 502,
      AI_UNAVAILABLE: 503,
      AI_CREDIT_EXHAUSTED: 503,
      AI_TIMEOUT: 504,
      SERVICE_UNAVAILABLE: 503,
      INTERNAL_ERROR: 500,
    });
  });

  it('API-010: takes its HTTP status from the code', () => {
    const error = new AppException(
      'WRONG_PHASE',
      'Not in the investigation phase.',
    );
    expect(error.getStatus()).toBe(409);
    expect(error.toBody()).toEqual({
      statusCode: 409,
      code: 'WRONG_PHASE',
      message: 'Not in the investigation phase.',
    });
  });

  it('API-010: details only for VALIDATION_FAILED', () => {
    const details = [{ path: 'email', message: 'Required' }];
    expect(
      new AppException('VALIDATION_FAILED', 'Invalid.', details).toBody(),
    ).toEqual({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'Invalid.',
      details,
    });
    expect(
      new AppException('NOT_FOUND', 'Nope.', details).toBody(),
    ).not.toHaveProperty('details');
  });
});

describe('toErrorBody', () => {
  it('API-010: sends an AppException as is', () => {
    expect(toErrorBody(new AppException('GAME_FINISHED', 'Over.'))).toEqual({
      statusCode: 409,
      code: 'GAME_FINISHED',
      message: 'Over.',
    });
  });

  it('API-003: an unmatched route gives 404 NOT_FOUND', () => {
    expect(toErrorBody(new NotFoundException('Cannot GET /api/x'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'No route matches this request.',
    });
  });

  it.each([
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [429, 'TOO_MANY_REQUESTS'],
  ])('API-011: a framework HttpException %i gives %s', (status, code) => {
    const body = toErrorBody(new HttpException('internal text', status));
    expect(body).toMatchObject({ statusCode: status, code });
    expect(body.message).not.toContain('internal text');
  });

  it.each(['entity.parse.failed', 'entity.too.large'])(
    'API-003: a body parser error (%s) gives 400 VALIDATION_FAILED',
    (type) => {
      const error = Object.assign(new Error('parser'), { type, status: 400 });
      const wrapped = new HttpException('Bad Request', 400, { cause: error });
      for (const e of [error, wrapped]) {
        expect(toErrorBody(e)).toMatchObject({
          statusCode: 400,
          code: 'VALIDATION_FAILED',
          details: [],
        });
      }
    },
  );

  it('API-011: anything else gives 500 INTERNAL_ERROR, with no internal message', () => {
    for (const error of [
      new Error('connection to db at 10.0.0.1 failed'),
      new HttpException('teapot', 418),
      'a string',
      undefined,
    ]) {
      const body = toErrorBody(error);
      expect(body).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error.',
      });
    }
  });
});
