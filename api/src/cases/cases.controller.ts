import { Controller, Get, Param } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import type { CaseView } from '../games/mappers.js';
import { caseNotFound, CaseIdPipe } from './case-id.pipe.js';
import { CasesRepository } from './cases.repository.js';

@Controller('cases')
export class CasesController {
  constructor(private readonly cases: CasesRepository) {}

  /** GET /api/cases (5.4): 200 CaseView[], active cases only (CASE-037). */
  @Can.Anyone()
  @Get()
  list(): Promise<CaseView[]> {
    return this.cases.listActive();
  }

  /**
   * GET /api/cases/:caseId (5.4): 200 CaseView. A malformed, unknown or retired
   * case gives 404 NOT_FOUND (API-005, CASE-037).
   */
  @Can.Anyone()
  @Get(':caseId')
  async get(@Param('caseId', CaseIdPipe) caseId: string): Promise<CaseView> {
    const view = await this.cases.findActive(caseId);
    if (view === null) {
      throw caseNotFound();
    }
    return view;
  }
}
