import { Body, Controller, Get, Param, Patch, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/admin.policy.js';
import type { AuthUser } from '../users/user.js';
import {
  type ChangePlanBody,
  changePlanSchema,
  type SimulatedFailureBody,
  simulatedFailureSchema,
} from './admin.schemas.js';
import {
  type AdminUserView,
  AdminUsersService,
} from './admin-users.service.js';
import { UserIdPipe } from './user-id.pipe.js';

/**
 * Section 5.5: administrator routes. A player gets 403 FORBIDDEN, a request
 * without a valid token 401 UNAUTHENTICATED (API-002), before the body is read
 * (API-007). No rate limit (API-012: every other route).
 */
@Can(AdminPolicy, 'administer')
@Controller()
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  /** GET /api/users (API-032): every user, without pagination. */
  @Get('users')
  list(): Promise<AdminUserView[]> {
    return this.users.list();
  }

  /** PATCH /api/users/:userId { plan } (API-030): the plan only. */
  @Patch('users/:userId')
  changePlan(
    @Param('userId', UserIdPipe) userId: string,
    @Body({ schema: changePlanSchema }) body: ChangePlanBody,
  ): Promise<AdminUserView> {
    return this.users.changePlan(userId, body.plan);
  }

  /** PUT /api/admin/simulated-failure { kind } (API-031): the caller's own. */
  @Put('admin/simulated-failure')
  setSimulatedFailure(
    @CurrentUser() caller: AuthUser,
    @Body({ schema: simulatedFailureSchema }) body: SimulatedFailureBody,
  ) {
    return this.users.setOwnSimulatedFailure(caller.id, body.kind);
  }
}
