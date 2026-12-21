/**
 * API-006: a price as a string with exactly 2 decimals, never a JSON number. The
 * value is a positive decimal string from the config module (section 0.1), such
 * as "4.99", "5" or "4.995"; extra decimals are rounded half-up, with integer
 * arithmetic so no precision is lost.
 */
export function toPrice(decimal: string): string {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(decimal.trim());
  if (match === null) {
    throw new Error(`Not a decimal number: "${decimal}"`);
  }
  const [, whole, fraction = ''] = match;
  const digits = fraction.padEnd(3, '0');
  let cents = BigInt(whole!) * 100n + BigInt(digits.slice(0, 2));
  if (digits.charAt(2) >= '5') {
    cents += 1n;
  }
  const units = cents / 100n;
  const rest = (cents % 100n).toString().padStart(2, '0');
  return `${units.toString()}.${rest}`;
}

/** The price of the FREE plan, always 0.00 (section 0.1). */
export const ZERO_PRICE = '0.00';
