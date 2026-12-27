import type { Outcome } from '../../api/types.js';

// How an outcome is written on screen, on every page: the enum values never appear
// (section 0), and the colour is never the only signal.
export const OUTCOME_LABELS: Record<Outcome, string> = {
  WIN: 'Won',
  MIXED: 'Mixed',
  LOSS: 'Lost',
};

// Text colours readable on paper only (DESIGN.md, section 2).
export const OUTCOME_CLASSES: Record<Outcome, string> = {
  WIN: 'text-won',
  MIXED: 'text-mixed',
  LOSS: 'text-stamp',
};
