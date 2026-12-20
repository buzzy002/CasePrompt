import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type RouterHistory,
} from 'vue-router';
import { setSessionExpiredHandler, useAuthStore } from '../stores/auth.js';
import LandingView from '../views/LandingView.vue';
import LoginView from '../views/LoginView.vue';
import RegisterView from '../views/RegisterView.vue';
import CasesView from '../views/CasesView.vue';
import GamesView from '../views/GamesView.vue';
import GameView from '../views/GameView.vue';
import PlansView from '../views/PlansView.vue';
import CheckoutView from '../views/CheckoutView.vue';
import AccountView from '../views/AccountView.vue';
import LegalView from '../views/LegalView.vue';
import AdminView from '../views/AdminView.vue';
import NotFoundView from '../views/NotFoundView.vue';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    requiresAdmin?: boolean;
  }
}

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'landing', component: LandingView },
  { path: '/login', name: 'login', component: LoginView },
  { path: '/register', name: 'register', component: RegisterView },
  {
    path: '/cases',
    name: 'cases',
    component: CasesView,
    meta: { requiresAuth: true },
  },
  {
    path: '/games',
    name: 'games',
    component: GamesView,
    meta: { requiresAuth: true },
  },
  {
    path: '/games/:gameId',
    name: 'game',
    component: GameView,
    meta: { requiresAuth: true },
  },
  { path: '/plans', name: 'plans', component: PlansView },
  {
    path: '/checkout',
    name: 'checkout',
    component: CheckoutView,
    meta: { requiresAuth: true },
  },
  {
    path: '/account',
    name: 'account',
    component: AccountView,
    meta: { requiresAuth: true },
  },
  { path: '/legal', name: 'legal', component: LegalView },
  {
    path: '/admin',
    name: 'admin',
    component: AdminView,
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
];

export function createAppRouter(history: RouterHistory) {
  const router = createRouter({ history, routes });

  // The guard reads the store when a navigation starts, never at import time.
  router.beforeEach(async (to) => {
    const auth = useAuthStore();

    if (to.meta.requiresAuth && !auth.isLoggedIn) {
      return { name: 'login', query: { redirect: to.fullPath } };
    }

    if (to.meta.requiresAdmin) {
      // After a page reload the token is there but the user is not loaded yet.
      if (auth.user === null) {
        try {
          // No redirect from the store: this guard decides below.
          await auth.fetchMe(false);
        } catch {
          // UNAUTHENTICATED cleared the session; any other error means "not known as admin".
        }
      }
      if (!auth.isLoggedIn) {
        return { name: 'login', query: { redirect: to.fullPath } };
      }
      if (!auth.isAdmin) {
        return { name: 'cases' };
      }
    }

    return true;
  });

  return router;
}

const router = createAppRouter(createWebHistory());

// An expired session on a protected page sends the player back to the login page.
setSessionExpiredHandler(() => {
  const current = router.currentRoute.value;
  if (current.meta.requiresAuth) {
    void router.push({ name: 'login', query: { redirect: current.fullPath } });
  }
});

export default router;