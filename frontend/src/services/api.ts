import axios from 'axios';
import { useAuthStore } from '../stores/auth';
import {
  mockDetectiveAction,
  resetMockInvestigation,
} from './mockInvestigation';
import type { ActionResponse } from './mockInvestigation';

// 1. Base URL dynamique via variable d'environnement
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Mode démo : répond sans serveur (VITE_USE_MOCK=true dans .env)
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// En mode démo, toutes les requêtes réussissent sans serveur (connexion, profil...)
if (USE_MOCK) {
  apiClient.defaults.adapter = async (config) => ({
    data: config.url === '/auth/login' ? { access_token: 'mock-token' } : {},
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
}

// 2. Intercepteur Requête : injecte le Bearer Token JWT
apiClient.interceptors.request.use((config) => {
  const authStore = useAuthStore();
  if (authStore.token) {
    config.headers.Authorization = `Bearer ${authStore.token}`;
  }
  return config;
});

// 3. Intercepteur Réponse : déconnexion automatique sur 401 (sauf sur les routes /auth/*)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRoute =
      error.config?.url?.startsWith('/auth/') ||
      error.config?.url === '/users/me/password';

    if (error.response?.status === 401 && !isAuthRoute) {
      const authStore = useAuthStore();
      authStore.clearSession();
      window.location.href = '/connexion';
    }
    return Promise.reject(error);
  },
);

// 4. Envoi de l'action du joueur vers le central IA (ou vers le mock en démo)
export async function sendDetectiveAction(
  action: string,
): Promise<ActionResponse> {
  if (USE_MOCK) return mockDetectiveAction(action);

  const response = await apiClient.post('/api/investigation/action', {
    action,
  });
  return response.data;
}

// Remet le faux serveur à zéro (sans effet quand le vrai serveur est utilisé)
export function resetInvestigationMock() {
  if (USE_MOCK) resetMockInvestigation();
}

export default apiClient;
