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
// Only in development (`npm run dev`): a production build always uses the real API, even
// with a stray .env.local, because the mock accepts any password.
// The import is dynamic so that a build without the mock does not contain it at all, nor its
// demo accounts and discount code.
export const api: Api =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK === 'true'
    ? (await import('./mock/endpoints.mock.js')).mockApi
    : realApi;
