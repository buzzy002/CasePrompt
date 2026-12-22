import { Module } from '@nestjs/common';
import { CASES_IMAGES_DIR, IMAGES_DIR } from './images-dir.js';
import { ImagesController } from './images.controller.js';

/** Section 5.6: the image files of the cases, served from `cases/images/` (API-040). */
@Module({
  controllers: [ImagesController],
  providers: [{ provide: IMAGES_DIR, useValue: CASES_IMAGES_DIR }],
})
export class ImagesModule {}
