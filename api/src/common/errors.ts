import { HttpException } from '@nestjs/common';

/**
 * HTTP status of every error code of API-011. These are the only codes: adding one
 * means adding it to the spec first.
 */
export const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  GAME_FINISHED: 409,
  WRONG_PHASE: 409,
  TURN_IN_PROGRESS: 409,
  GAME_BLOCKED: 409,
  ALREADY_ON_PLAN: 409,
  INVALID_DISCOUNT_CODE: 400,
  QUOTA_EXHAUSTED: 429,
  TOO_MANY_REQUESTS: 429,
  AI_UNUSABLE: 502,
  AI_UNAVAILABLE: 503,
  AI_CREDIT_EXHAUSTED: 503,
  AI_TIMEOUT: 504,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
} as const;

/** The error codes of API-011. */
export type ErrorCode = keyof typeof ERROR_STATUS;

/** One problem of a VALIDATION_FAILED error (API-010). */
export interface ValidationDetail {
  path: string;
  message: string;
}

/** The body of every error response (API-010). */
export interface ErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details?: ValidationDetail[];
}

/**
 * An error the API answers on purpose: its HTTP status comes from the code
 * (API-011), and the global filter sends it in the shape of API-010. `message` is
 * in English, for developers and logs.
 */
export class AppException extends HttpException {
  readonly code: ErrorCode;
  readonly details?: ValidationDetail[];

  constructor(code: ErrorCode, message: string, details?: ValidationDetail[]) {
    super(message, ERROR_STATUS[code]);
    this.code = code;
    // API-010: `details` is present only for VALIDATION_FAILED.
    if (code === 'VALIDATION_FAILED') {
      this.details = details ?? [];
    }
  }

  toBody(): ErrorBody {
    const body: ErrorBody = {
      statusCode: this.getStatus(),
      code: this.code,
      message: this.message,
    };
    if (this.details !== undefined) {
      body.details = this.details;
    }
    return body;
  }
}
