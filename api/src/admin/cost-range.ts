import { validationException } from '../common/validation.pipe.js';
import type { CostsQuery } from './admin.schemas.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** OPS-020: without `from`, the range is `to` and the 29 days before it. */
const DEFAULT_DAYS_BEFORE = 29;

/** OPS-020: the longest range, counting both ends. */
const MAX_DAYS = 366;

/** The first day PostgreSQL and `YYYY-MM-DD` can both write. */
const FIRST_DAY = '0001-01-01';

/** Whole UTC days, both included (OPS-020). */
export interface CostRange {
  /** `YYYY-MM-DD`. */
  from: string;
  /** `YYYY-MM-DD`. */
  to: string;
  /** Every day from `from` to `to`, in order. */
  days: string[];
  /** The first and the last millisecond of the range. */
  start: Date;
  end: Date;
}

const startOf = (day: string) => Date.parse(`${day}T00:00:00.000Z`);
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * OPS-020: the days the cost figures cover, with the defaults filled in. `to` before
 * `from`, or more than 366 days counting both ends, gives 400 VALIDATION_FAILED.
 */
export function costRange(query: CostsQuery, now: Date): CostRange {
  const to = query.to ?? dayOf(now.getTime());
  const from =
    query.from ??
    dayOf(
      Math.max(startOf(to) - DEFAULT_DAYS_BEFORE * DAY_MS, startOf(FIRST_DAY)),
    );
  const start = startOf(from);
  const length = (startOf(to) - start) / DAY_MS + 1;
  if (length < 1) {
    throw validationException([
      { path: ['to'], message: 'Must not be before `from`.' },
    ]);
  }
  if (length > MAX_DAYS) {
    throw validationException([
      {
        path: ['from'],
        message: `The range must not be longer than ${MAX_DAYS} days.`,
      },
    ]);
  }
  return {
    from,
    to,
    days: Array.from({ length }, (_, i) => dayOf(start + i * DAY_MS)),
    start: new Date(start),
    end: new Date(startOf(to) + DAY_MS - 1),
  };
}
