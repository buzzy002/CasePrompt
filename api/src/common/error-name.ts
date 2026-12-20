/**
 * What the server log may say about an unexpected error: its name, and its code when it
 * has one (a Prisma error), never its message. A database error message can quote the
 * values of the query, so a player's text (AI-051, PRIV-001).
 */
export function errorName(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'non-error value';
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? `${error.name} ${code}` : error.name;
}
