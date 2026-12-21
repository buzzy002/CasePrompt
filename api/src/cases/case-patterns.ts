import { codePointLength } from '../common/text.js';

/** Section 2.3: the pattern of a case `id`, 1 to 50 characters. */
const CASE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CASE_ID_MAX = 50;

/** Section 2.3: the pattern of `scene.image` and `resolution.image`, a file name only. */
const IMAGE = /^[a-z0-9-]+\.(png|jpg|webp)$/;

/** True when `value` follows the case-id pattern of section 2.3. */
export function isCaseId(value: string): boolean {
  return CASE_ID.test(value) && codePointLength(value) <= CASE_ID_MAX;
}

/** True when `value` follows the image pattern of section 2.3. */
export function isImageName(value: string): boolean {
  return IMAGE.test(value);
}
