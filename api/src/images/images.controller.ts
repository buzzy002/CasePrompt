import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  StreamableFile,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { isImageName } from '../cases/case-patterns.js';
import { AppException } from '../common/errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IMAGES_DIR } from './images-dir.js';

/** The content type of each extension the image pattern of 2.3 allows. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

/** API-005, API-041: the same 404 for a malformed, unreferenced or missing image. */
function imageNotFound(): AppException {
  return new AppException('NOT_FOUND', 'This image does not exist.');
}

@Controller('images')
export class ImagesController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(IMAGES_DIR) private readonly dir: string,
  ) {}

  /**
   * GET /api/images/:fileName (API-041), public: an `<img>` tag sends no token.
   * In order: the image pattern of 2.3, before any disk access, so `../` can never
   * reach the disk; then the name must be the `sceneImage` or `resolutionImage` of
   * a loaded case, or the `image` of one of its items (7.7); then the file must exist in the images folder (API-040).
   * Anything else gives 404 NOT_FOUND (API-005).
   */
  @Public()
  @Get(':fileName')
  @Header('X-Content-Type-Options', 'nosniff')
  async get(@Param('fileName') fileName: string): Promise<StreamableFile> {
    if (!isImageName(fileName)) {
      throw imageNotFound();
    }
    const referenced = await this.prisma.case.findFirst({
      where: {
        OR: [
          { sceneImage: fileName },
          { resolutionImage: fileName },
          { items: { some: { image: fileName } } },
        ],
      },
      select: { id: true },
    });
    if (referenced === null) {
      throw imageNotFound();
    }

    const path = join(this.dir, fileName);
    const size = await stat(path).then(
      (stats) => (stats.isFile() ? stats.size : null),
      () => null,
    );
    if (size === null) {
      throw imageNotFound();
    }
    return new StreamableFile(createReadStream(path), {
      type: CONTENT_TYPES[extname(fileName)],
      length: size,
    });
  }
}
