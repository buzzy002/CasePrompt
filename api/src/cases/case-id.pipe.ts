import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppException } from '../common/errors.js';
import { isCaseId } from './case-patterns.js';

/** The 404 of API-005 and CASE-037: the same answer for malformed, unknown and retired cases. */
export function caseNotFound(): AppException {
  return new AppException('NOT_FOUND', 'This case does not exist.');
}

/**
 * API-005: a `:caseId` that does not follow the case-id pattern of section 2.3
 * gives 404 NOT_FOUND, never 400.
 */
@Injectable()
export class CaseIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isCaseId(value)) {
      throw caseNotFound();
    }
    return value;
  }
}
