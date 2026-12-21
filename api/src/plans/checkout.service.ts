import { Injectable } from '@nestjs/common';
import { AppException } from '../common/errors.js';
import { AppConfig } from '../config/config.js';
import type { AuthUser } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  type CheckoutQuote,
  isValidDiscountCode,
  toPremiumQuote,
} from './plans.js';

function alreadyOnPlan(): AppException {
  return new AppException('ALREADY_ON_PLAN', 'You already have this plan.');
}

/** The fake checkout (OPS-005 to OPS-007): no payment, a discount code only. */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly config: AppConfig,
    private readonly users: UsersRepository,
  ) {}

  /**
   * API-026: ALREADY_ON_PLAN first (409), then the code (400
   * INVALID_DISCOUNT_CODE when empty or unknown, OPS-006). `plan` is always
   * PREMIUM here: the schema refuses FREE.
   */
  private check(user: AuthUser, discountCode: string): void {
    if (user.plan === 'PREMIUM') {
      throw alreadyOnPlan();
    }
    if (
      !isValidDiscountCode(discountCode, this.config.constants.DISCOUNT_CODES)
    ) {
      throw new AppException(
        'INVALID_DISCOUNT_CODE',
        'This discount code is not valid.',
      );
    }
  }

  /** POST /api/checkout/discount: checks and returns the quote; changes nothing (API-026). */
  quote(user: AuthUser, discountCode: string): CheckoutQuote {
    this.check(user, discountCode);
    return toPremiumQuote(this.config.constants);
  }

  /**
   * POST /api/checkout: checks again, then moves the user to PREMIUM (API-026,
   * OPS-006). It applies at once (OPS-004) and never expires (OPS-007).
   */
  async checkout(user: AuthUser, discountCode: string): Promise<AuthUser> {
    this.check(user, discountCode);
    const upgraded = await this.users.upgradeFromFree(user.id);
    if (upgraded !== null) {
      return upgraded;
    }
    // Not on FREE any more: another checkout or an administrator was faster,
    // or the account was deleted meanwhile (API-002).
    const current = await this.users.findById(user.id);
    if (current === null) {
      throw new AppException(
        'UNAUTHENTICATED',
        'Your session is no longer valid. Please sign in again.',
      );
    }
    throw alreadyOnPlan();
  }
}
