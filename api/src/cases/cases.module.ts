import { Module } from '@nestjs/common';
import { CasesController } from './cases.controller.js';
import { CasesRepository } from './cases.repository.js';

/** The case routes of 5.4: list and read the active cases (CASE-037). */
@Module({
  controllers: [CasesController],
  providers: [CasesRepository],
  exports: [CasesRepository],
})
export class CasesModule {}
