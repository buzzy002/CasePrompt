import type { AiFailureKind } from '../../api/types.js';

// The enum values never appear on screen (section 0). Shared by the simulated failure switch
// and the call log, so that a failure has the same name in both.
export const FAILURE_LABELS: Record<AiFailureKind, string> = {
  TIMEOUT: 'Timeout',
  UNAVAILABLE: 'Unavailable',
  CREDIT_EXHAUSTED: 'Credit exhausted',
  UNUSABLE: 'Unusable answer',
};
