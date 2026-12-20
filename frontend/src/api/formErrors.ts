import { ApiError } from './client.js';
import { messageFor } from './errorMessages.js';
import type { ErrorCode } from './types.js';

/** What a form shows after a failed request. */
export type FormErrors<Field extends string> = {
  /** The text chosen from the code (API-051), never the API's `message`. */
  message: string;
  /** The `details` of VALIDATION_FAILED, under the field they are about (API-011). */
  fields: Record<Field, string[]>;
};

/**
 * The text comes from the code only (API-051); an error that is not an ApiError (network,
 * bug) shows the INTERNAL_ERROR text. For VALIDATION_FAILED, each detail is shown next to
 * its field, as API-011 allows; a detail about no field of this form adds nothing to the
 * code's message, so it is not shown.
 */
export function formErrorsFor<Field extends string>(
  error: unknown,
  fieldNames: readonly Field[],
): FormErrors<Field> {
  const code: ErrorCode =
    error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
  const fields = Object.fromEntries(
    fieldNames.map((name) => [name, [] as string[]]),
  ) as Record<Field, string[]>;
  if (error instanceof ApiError && error.code === 'VALIDATION_FAILED') {
    for (const detail of error.details ?? []) {
      if ((fieldNames as readonly string[]).includes(detail.path)) {
        fields[detail.path as Field].push(detail.message);
      }
    }
  }
  return { message: messageFor(code), fields };
}
