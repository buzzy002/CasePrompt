import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../users/user.js';

/**
 * Section 5.5: the administrator routes. Routes declare
 * `@Can(AdminPolicy, 'administer')` (SEC-007): a player gets 403 FORBIDDEN, a
 * request without a valid token 401 UNAUTHENTICATED (API-002).
 */
@Policy()
export class AdminPolicy {
  // `null` is a guest: the check runs even before anyone has logged in.
  administer(user: AuthUser | null): boolean {
    return user?.role === 'ADMINISTRATOR';
  }
}
