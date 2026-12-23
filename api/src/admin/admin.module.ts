import { Module } from '@nestjs/common';
import { AdminCallsService } from './admin-calls.service.js';
import { AdminCostsController } from './admin-costs.controller.js';
import { AdminCostsService } from './admin-costs.service.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersService } from './admin-users.service.js';

/** The administrator routes of section 5.5. */
@Module({
  controllers: [AdminUsersController, AdminCostsController],
  providers: [AdminUsersService, AdminCostsService, AdminCallsService],
})
export class AdminModule {}
