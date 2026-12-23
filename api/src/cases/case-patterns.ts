import { codePointLength } from '../common/text.js';

/** Section 2.3: the pattern of a case `id`, 1 to 50 characters. */
export const CASE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const CASE_ID_MAX = 50;

/** Section 2.3: the pattern of `scene.image` and `resolution.image`, a file name only. */
export const IMAGE = /^[a-z0-9-]+\.(png|jpg|webp)$/;

/** CASE-011: the pattern of an action, item or ending id. */
export const ENTRY_ID = /^[a-z][a-z0-9_]{0,49}$/;

/** True when `value` follows the case-id pattern of section 2.3. */
export function isCaseId(value: string): boolean {
  return CASE_ID.test(value) && codePointLength(value) <= CASE_ID_MAX;
}

/** True when `value` follows the image pattern of section 2.3. */
export function isImageName(value: string): boolean {
  return IMAGE.test(value);
}
