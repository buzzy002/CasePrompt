import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppException } from '../common/errors.js';

/** The textual form of a UUID, any version (the ids of Game and User, section 4.2). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The 404 of API-005 and ENG-020: the same answer for malformed, unknown and foreign ids. */
export function gameNotFound(): AppException {
  return new AppException('NOT_FOUND', 'This game does not exist.');
}

/**
 * API-005: a `:gameId` that is not a UUID gives 404 NOT_FOUND, never 400, so a
 * malformed id cannot be told apart from an unknown or foreign one (ENG-020).
 */
@Injectable()
export class GameIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!UUID.test(value)) {
      throw gameNotFound();
    }
    return value.toLowerCase();
  }
}
