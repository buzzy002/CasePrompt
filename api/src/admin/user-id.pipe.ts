import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppException } from '../common/errors.js';

/** The textual form of a UUID, any version (the ids of User and AiCall, section 4.2). */
export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** API-005: the same 404 for a malformed and an unknown user id. */
export function userNotFound(): AppException {
  return new AppException('NOT_FOUND', 'This user does not exist.');
}

/** API-005: a `:userId` that is not a UUID gives 404 NOT_FOUND, never 400. */
@Injectable()
export class UserIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!UUID.test(value)) {
      throw userNotFound();
    }
    return value.toLowerCase();
  }
}
