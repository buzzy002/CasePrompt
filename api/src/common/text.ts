import { z } from 'zod';

/**
 * Length of a text in Unicode code points (section 0: "Characters"), so an emoji
 * counts as 1. Never use `text.length`, which counts UTF-16 units.
 */
export function codePointLength(text: string): number {
  // Code points are exactly what section 0 asks for, not graphemes.
  // oxlint-disable-next-line typescript/no-misused-spread
  return [...text].length;
}

export interface TextLimits {
  /** Minimum length in code points, after trimming unless `trim` is false. */
  min?: number;
  /** Maximum length in code points, after trimming unless `trim` is false. */
  max?: number;
  /**
   * Trim leading and trailing whitespace before measuring, and return the trimmed
   * text (section 0). Only passwords set it to false: they are measured as typed.
   */
  trim?: boolean;
}

/**
 * Zod string schema whose limits are counted in code points (section 0), never with
 * Zod's own `.min()` / `.max()`, which count UTF-16 units. By default the text is
 * trimmed first, and the parsed value is the trimmed text.
 */
export function text({ min, max, trim = true }: TextLimits = {}) {
  const base = trim ? z.string().trim() : z.string();
  return base.superRefine((value, ctx) => {
    const length = codePointLength(value);
    if (min !== undefined && length < min) {
      ctx.addIssue({
        code: 'custom',
        message:
          min === 1
            ? 'Must not be empty.'
            : `Must be at least ${min} characters long.`,
      });
    }
    if (max !== undefined && length > max) {
      ctx.addIssue({
        code: 'custom',
        message: `Must be at most ${max} characters long.`,
      });
    }
  });
}
