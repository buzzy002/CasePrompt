import { Injectable, StandardSchemaValidationPipe } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { z } from 'zod';
import { AppException, ValidationDetail } from './errors.js';

/**
 * API-003: the body schema of a route that takes no body. It accepts an empty
 * body or `{}`, and rejects unknown fields: `@Body({ schema: emptyBody })`.
 */
export const emptyBody = z.strictObject({}).optional();

function pathOf(issue: StandardSchemaV1.Issue): string {
  return (issue.path ?? [])
    .map((segment) =>
      String(typeof segment === 'object' ? segment.key : segment),
    )
    .join('.');
}

/** API-003: a failed schema gives 400 VALIDATION_FAILED with details (API-010). */
export function validationException(
  issues: readonly StandardSchemaV1.Issue[],
): AppException {
  const details: ValidationDetail[] = issues.map((issue) => ({
    path: pathOf(issue),
    message: issue.message,
  }));
  return new AppException(
    'VALIDATION_FAILED',
    'Request validation failed.',
    details,
  );
}

/**
 * Global pipe: validates every `@Body({ schema })`, `@Query({ schema })` and
 * `@Param(name, { schema })` before the handler runs (API-003). Object schemas MUST
 * be strict (`z.strictObject`), so unknown fields are rejected instead of being
 * silently dropped; a non-strict one is a programming error (500).
 */
@Injectable()
export class ValidationPipe extends StandardSchemaValidationPipe {
  constructor() {
    super({ exceptionFactory: validationException });
  }

  protected override validate<T = unknown>(
    value: unknown,
    schema: StandardSchemaV1,
    options?: Record<string, unknown>,
  ) {
    if (schema instanceof z.ZodObject && !isStrict(schema)) {
      throw new Error(
        'API-003: request schemas must be strict: use z.strictObject().',
      );
    }
    return super.validate<T>(value, schema, options);
  }
}

function isStrict(schema: z.ZodObject): boolean {
  return schema.def.catchall instanceof z.ZodNever;
}
