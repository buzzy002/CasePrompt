import { z } from 'zod';
import { isCaseId } from '../cases/case-patterns.js';

/**
 * Body of POST /api/games (5.4): `{ caseId }`, nothing else (API-003). The case id
 * must follow the pattern of section 2.3; a well-formed id of an unknown or
 * retired case is 404 NOT_FOUND (API-022, CASE-037).
 */
export const startGameSchema = z.strictObject({
  caseId: z.string().refine(isCaseId, {
    message: 'Must be a case id.',
  }),
});
export type StartGameBody = z.infer<typeof startGameSchema>;
