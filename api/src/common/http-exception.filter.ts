import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppException, ErrorBody, ErrorCode } from './errors.js';

/** Errors of the JSON body parser: malformed JSON, body over 16 kB… (API-003) */
const BODY_PARSER_ERRORS = new Set([
  'entity.parse.failed',
  'entity.too.large',
  'entity.verify.failed',
  'encoding.unsupported',
  'charset.unsupported',
  'request.size.invalid',
  'stream.encoding.set',
  'parameters.too.many',
]);

function isBodyParserError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const type = (error as { type?: unknown }).type;
  return typeof type === 'string' && BODY_PARSER_ERRORS.has(type);
}

/**
 * A request Express refused before any route ran: a body parser error, or a URL
 * with an invalid percent-encoding. Nest's Express adapter wraps them in an
 * HttpException whose `cause` is the original error.
 */
function isMalformedRequest(error: unknown): boolean {
  const cause = error instanceof HttpException ? error.cause : error;
  return isBodyParserError(cause) || cause instanceof URIError;
}

/**
 * HttpExceptions thrown by Nest itself (unmatched route, API-003) or by a guard or
 * throttler of a later step (API-002, API-012), mapped to their code of API-011.
 * Their own message is not sent: it may hold internal details.
 */
const FRAMEWORK_CODES = new Map<number, ErrorCode>([
  [401, 'UNAUTHENTICATED'],
  [403, 'FORBIDDEN'],
  [404, 'NOT_FOUND'],
  [429, 'TOO_MANY_REQUESTS'],
]);

const FRAMEWORK_MESSAGES: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: 'Authentication is required.',
  FORBIDDEN: 'This role is not allowed to do this.',
  NOT_FOUND: 'No route matches this request.',
  TOO_MANY_REQUESTS: 'Too many requests.',
};

/** Turns any error into the body of API-010, with a code of API-011. */
export function toErrorBody(error: unknown): ErrorBody {
  if (error instanceof AppException) {
    return error.toBody();
  }
  if (isMalformedRequest(error)) {
    // API-003: malformed JSON and a body over 16 kB give 400 VALIDATION_FAILED.
    return new AppException(
      'VALIDATION_FAILED',
      'The request is malformed: invalid JSON, a body over 16 kB or a bad URL.',
      [],
    ).toBody();
  }
  if (error instanceof HttpException) {
    const code = FRAMEWORK_CODES.get(error.getStatus());
    if (code !== undefined) {
      return new AppException(
        code,
        FRAMEWORK_MESSAGES[code] ?? 'Request refused.',
      ).toBody();
    }
  }
  // API-011: anything else, with no stack trace or internal message.
  return new AppException('INTERNAL_ERROR', 'Internal server error.').toBody();
}

/** Global filter: every error response has the shape of API-010. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost): void {
    const body = toErrorBody(error);
    if (body.code === 'INTERNAL_ERROR') {
      // Only in the server log, never in the response (API-011).
      this.logger.error(
        error instanceof Error ? (error.stack ?? error.message) : String(error),
      );
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(body.statusCode)
      .json(body);
  }
}
