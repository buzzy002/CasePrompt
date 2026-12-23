import { Controller, Get, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/admin.policy.js';
import { AdminCallsService, type CallsPage } from './admin-calls.service.js';
import { AdminCostsService, type CostsView } from './admin-costs.service.js';
import {
  type CallsQuery,
  callsQuerySchema,
  type CostsQuery,
  costsQuerySchema,
} from './admin.schemas.js';

/** Section 5.5: the cost figures and the call log, for administrators only (O4). */
@Can(AdminPolicy, 'administer')
@Controller('admin')
export class AdminCostsController {
  constructor(
    private readonly costsService: AdminCostsService,
    private readonly callsService: AdminCallsService,
  ) {}

  /** GET /api/admin/costs?from&to (OPS-020 to OPS-022). */
  @Get('costs')
  costs(
    @Query({ schema: costsQuerySchema }) query: CostsQuery,
  ): Promise<CostsView> {
    return this.costsService.costs(query);
  }

  /** GET /api/admin/calls?limit&cursor (OPS-013). */
  @Get('calls')
  calls(
    @Query({ schema: callsQuerySchema }) query: CallsQuery,
  ): Promise<CallsPage> {
    return this.callsService.page(query);
  }
}
