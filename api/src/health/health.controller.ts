import { Controller, Get, Logger } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { AppException } from '../common/errors.js';
import { errorName } from '../common/error-name.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The body of `GET /api/health` (5.4, OPS-034). */
export interface HealthView {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * GET /api/health (5.4, OPS-034), public: 200 when the API can reach the database,
   * else 503 SERVICE_UNAVAILABLE. No rate limit (API-012). Used by Docker's health
   * check and by the deployment. Not @nestjs/terminus: its response bodies are not
   * those of 5.4 and API-010.
   */
  @Public()
  @Get()
  async health(): Promise<HealthView> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      // The name only: a driver message can hold the connection settings (SEC-008).
      this.logger.error(`The database is unreachable: ${errorName(error)}`);
      throw new AppException(
        'SERVICE_UNAVAILABLE',
        'The database is unreachable.',
      );
    }
    return { status: 'ok' };
  }
}
