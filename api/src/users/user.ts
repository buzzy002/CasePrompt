import type { AiFailureKind, Plan, Role } from '../generated/prisma/enums.js';

/**
 * The signed-in user as the app sees it, read again from the database on every
 * request (API-002). The password hash never leaves UsersRepository.
 */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  simulatedFailure: AiFailureKind | null;
}

/** The `UserView` shape of section 5.3. */
export interface UserView {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  simulatedFailure: AiFailureKind | null;
}

/**
 * API-004: the explicit mapping to `UserView`. `simulatedFailure` is always null
 * for a user who is not an ADMINISTRATOR (section 5.3, DATA-023), even if a row
 * broke that rule.
 */
export function toUserView(user: AuthUser): UserView {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    plan: user.plan,
    simulatedFailure:
      user.role === 'ADMINISTRATOR' ? user.simulatedFailure : null,
  };
}

// Tells @nestjs/authentication what @CurrentUser() returns, and that sign-in
// gives an access token alone (SEC-006: no refresh tokens).
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
    refreshTokens: false;
  }
}
