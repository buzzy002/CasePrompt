import { realApi, type Api } from './endpoints.js';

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
} from './endpoints.js';

// VITE_USE_MOCK=true: in-memory mock, no back end needed. Anything else: the real API.
// The import is dynamic so that a build without the mock does not contain it at all, nor its
// demo accounts and discount code.
export const api: Api =
  import.meta.env.VITE_USE_MOCK === 'true'
    ? (await import('./mock/endpoints.mock.js')).mockApi
    : realApi;
