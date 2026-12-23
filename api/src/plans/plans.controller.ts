import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RateLimit } from '../auth/rate-limit.js';
import { AppConfig } from '../config/config.js';
import { type AuthUser, toUserView, type UserView } from '../users/user.js';
import { type CheckoutBody, checkoutSchema } from './checkout.schemas.js';
import { CheckoutService } from './checkout.service.js';
import { type CheckoutQuote, type PlanView, toPlanViews } from './plans.js';

@Controller()
export class PlansController {
  constructor(
    private readonly config: AppConfig,
    private readonly checkouts: CheckoutService,
  ) {}

  /**
   * GET /api/plans (5.4, API-025), public: the two PlanView, every value from the
   * config module (section 0.1). No rate limit (API-012).
   */
  @Public()
  @Get('plans')
  plans(): PlanView[] {
    return toPlanViews(this.config.constants);
  }

  /**
   * POST /api/checkout/discount (5.4, API-026): 200 CheckoutQuote; changes
   * nothing. Checks in the order of API-007: authentication, rate limit (checkout
   * group, 5 per 15 minutes, API-012), body (400), ALREADY_ON_PLAN, the code.
   */
  @Can.Anyone()
  @RateLimit('checkout')
  @Post('checkout/discount')
  @HttpCode(200)
  discount(
    @CurrentUser() user: AuthUser,
    @Body({ schema: checkoutSchema }) body: CheckoutBody,
  ): CheckoutQuote {
    return this.checkouts.quote(user, body.discountCode);
  }

  /**
   * POST /api/checkout (5.4, API-026): checks again, then sets the plan to
   * PREMIUM. 200 UserView. Same rate limit group as /discount (API-012).
   */
  @Can.Anyone()
  @RateLimit('checkout')
  @Post('checkout')
  @HttpCode(200)
  async checkout(
    @CurrentUser() user: AuthUser,
    @Body({ schema: checkoutSchema }) body: CheckoutBody,
  ): Promise<UserView> {
    return toUserView(await this.checkouts.checkout(user, body.discountCode));
  }
}
