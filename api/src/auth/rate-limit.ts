import {
  applyDecorators,
  type ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  seconds,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
} from '@nestjs/throttler';
import type { Request } from 'express';
import type { AuthUser } from '../users/user.js';

/**
 * API-012: the rate limit groups. The routes of one group share one counter per
 * client. A later step declares its route with `@RateLimit('<group>')`.
 */
export const RATE_LIMIT_GROUPS = [
  'register',
  'login',
  'turns',
  'games',
  'checkout',
] as const;
export type RateLimitGroup = (typeof RATE_LIMIT_GROUPS)[number];

export interface RateLimit {
  limit: number;
  /** Window, in milliseconds. */
  ttl: number;
}

/**
 * API-012: the limits of the table, per group. These are spec values, not
 * tunable constants of section 0.1. Tests override the RATE_LIMITS provider with
 * lower ones.
 */
export const DEFAULT_RATE_LIMITS: Readonly<Record<RateLimitGroup, RateLimit>> =
  Object.freeze({
    // POST /api/auth/register: 5 per 15 minutes.
    register: { limit: 5, ttl: seconds(15 * 60) },
    // POST /api/auth/login and DELETE /api/auth/me, together: 5 per minute.
    login: { limit: 5, ttl: seconds(60) },
    // The two turn routes and POST /api/games/:gameId/resolution: 20 per minute.
    turns: { limit: 20, ttl: seconds(60) },
    // POST /api/games: 10 per minute.
    games: { limit: 10, ttl: seconds(60) },
    // POST /api/checkout/discount and POST /api/checkout: 5 per 15 minutes.
    checkout: { limit: 5, ttl: seconds(15 * 60) },
  });

/** Injection token of the limits, so tests can lower them. */
export const RATE_LIMITS = Symbol('RATE_LIMITS');

const RATE_LIMIT_GROUP = 'caseprompt:rate-limit-group';

/**
 * API-012: puts a route in a rate limit group. Above the limit: 429
 * TOO_MANY_REQUESTS. Every request that reaches the route counts, accepted or
 * rejected by validation or by the handler. Being a route guard, it runs after
 * the global authentication and authorization guards (API-007: 401, then 403,
 * then 429), and before validation (400).
 */
export function RateLimit(group: RateLimitGroup) {
  return applyDecorators(
    SetMetadata(RATE_LIMIT_GROUP, group),
    UseGuards(ThrottlerGuard),
  );
}

const reflector = new Reflector();

function groupOf(context: ExecutionContext): RateLimitGroup | undefined {
  return reflector.getAllAndOverride<RateLimitGroup | undefined>(
    RATE_LIMIT_GROUP,
    [context.getHandler(), context.getClass()],
  );
}

/**
 * API-012: a request with a valid token is counted per user; a public route, or
 * a request without a valid token, per client IP. `req.ip` is the real IP behind
 * the one proxy, since `trust proxy` is 1 (SEC-001).
 */
export function trackerOf(req: Request & { user?: AuthUser | null }): string {
  return req.user ? `user:${req.user.id}` : `ip:${req.ip ?? 'unknown'}`;
}

/** The options of ThrottlerModule: one named throttler per group of API-012. */
export function throttlerOptions(
  limits: Readonly<Record<RateLimitGroup, RateLimit>>,
): ThrottlerModuleOptions {
  return {
    throttlers: RATE_LIMIT_GROUPS.map((group) => ({
      name: group,
      limit: limits[group].limit,
      ttl: limits[group].ttl,
      // A route is counted only by the throttler of its own group.
      skipIf: (context: ExecutionContext) => groupOf(context) !== group,
    })),
    getTracker: (req) => trackerOf(req as Request),
    // The routes of one group share one counter per client (API-012), so the
    // key is the group and the client, not the route.
    generateKey: (_context, tracker, group) => `${group}:${tracker}`,
  };
}
