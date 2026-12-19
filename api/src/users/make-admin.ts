import type { PrismaClient } from '../generated/prisma/client.js';
import type { Role } from '../generated/prisma/enums.js';

/** The arguments of `npm run make-admin -- <email> [--demote]` (API-030). */
export interface MakeAdminArgs {
  email: string;
  demote: boolean;
}

export const MAKE_ADMIN_USAGE =
  'Usage: npm run make-admin -- <email> [--demote]';

/** Parses the command line, or returns null when it is not valid. */
export function parseMakeAdminArgs(
  argv: readonly string[],
): MakeAdminArgs | null {
  const demote = argv.includes('--demote');
  const rest = argv.filter((arg) => arg !== '--demote');
  if (rest.length !== 1 || rest[0].startsWith('--')) {
    return null;
  }
  // API-020: emails are stored trimmed and lowercased.
  const email = rest[0].trim().toLowerCase();
  return email === '' ? null : { email, demote };
}

/**
 * API-030: roles change on the server only, never through the API. Makes the
 * user ADMINISTRATOR, or with `demote` PLAYER, which also clears
 * `simulatedFailure` (DATA-023). Returns the new role, or null for an unknown
 * email. The API reads the role from the database on every request (API-002),
 * so it applies at once, without logging in again.
 */
export async function changeRole(
  db: PrismaClient,
  { email, demote }: MakeAdminArgs,
): Promise<Role | null> {
  const role: Role = demote ? 'PLAYER' : 'ADMINISTRATOR';
  const { count } = await db.user.updateMany({
    where: { email },
    data: demote ? { role, simulatedFailure: null } : { role },
  });
  return count === 0 ? null : role;
}
