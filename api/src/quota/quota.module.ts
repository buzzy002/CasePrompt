import { Module } from '@nestjs/common';
import { QuotaService } from './quota.service.js';

/** The monthly game quota (ENG-083, OPS-001 to OPS-004), used by POST /api/games. */
@Module({
  providers: [QuotaService],
  exports: [QuotaService],
})
export class QuotaModule {}
