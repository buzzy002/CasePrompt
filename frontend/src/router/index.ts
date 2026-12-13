import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type RouterHistory,
} from 'vue-router';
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

// No navigation guard yet: it comes with step F4.
export function createAppRouter(history: RouterHistory) {
  return createRouter({ history, routes });
}

export default createAppRouter(createWebHistory());