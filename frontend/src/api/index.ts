import { realApi, type Api } from './endpoints'
import { mockApi } from './mock/endpoints.mock'

export type {
  AdminUserRow,
  Api,
  CallRow,
  CallsPage,
  CostsPerDay,
  CostsPerPlayer,
  CostsReport,
  CostsTotals,
  LoginResult,
} from './endpoints'

// VITE_USE_MOCK=true: in-memory mock, no back end needed. Anything else: the real API.
export const api: Api = import.meta.env.VITE_USE_MOCK === 'true' ? mockApi : realApi