/**
 * The page to open after login or sign-up, from the `?redirect=` query. Only a path of this
 * site is accepted, so a link can never send the player to another site after they sign in.
 */
export function safeRedirect(redirect: unknown, fallback = '/cases'): string {
  if (
    typeof redirect === 'string' &&
    redirect.startsWith('/') &&
    !redirect.startsWith('//') &&
    !redirect.startsWith('/\\')
  ) {
    return redirect;
  }
  return fallback;
}
