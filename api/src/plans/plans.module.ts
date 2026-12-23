import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { CheckoutService } from './checkout.service.js';
import { PlansController } from './plans.controller.js';

/** Plans and the fake checkout (API-025, API-026, OPS-005 to OPS-007). */
@Module({
  imports: [UsersModule],
  controllers: [PlansController],
  providers: [CheckoutService],
})
export class PlansModule {}
