import { join } from 'node:path';

/**
 * API-040: injection token of the folder the images are served from, a parameter
 * of the image module. Outside tests it is always CASES_IMAGES_DIR; only
 * end-to-end tests override it, with the fixture images (CASE-022). It is not an
 * environment variable.
 */
export const IMAGES_DIR = Symbol('IMAGES_DIR');

/** `cases/images/`, from `api/src/images/` and from `api/dist/images/` alike. */
export const CASES_IMAGES_DIR = join(
  import.meta.dirname,
  '../../../cases/images',
);
