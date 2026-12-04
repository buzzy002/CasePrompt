# Case Prompt — Frontend

Interface web du jeu d'enquête Case Prompt (Vue 3, TypeScript, Vite, Tailwind CSS v4, Pinia).

## Démarrage

    cp .env.example .env
    npm install
    npm run dev              # http://localhost:5173

## Variables d'environnement

- `VITE_API_URL` : adresse du backend (par défaut `http://localhost:3000`).
- `VITE_USE_MOCK` : `true` pour le mode démo sans backend (connexion et enquête simulées).
  À laisser à `false` en production.

## Scripts

- `npm run dev` : serveur de développement
- `npm run build` : vérification des types (vue-tsc) puis build de production
- `npm run preview` : prévisualise le build

## Structure

- `src/views/` : pages (enquête, auth, profil, tarifs…)
- `src/components/common/` : composants réutilisables (BaseButton, BaseInput, PaperCard)
- `src/stores/` : état global Pinia (authentification)
- `src/services/api.ts` : client Axios (JWT, gestion du 401, mode démo)
- `src/services/mockInvestigation.ts` : faux serveur d'enquête pour le mode démo
- `src/router/` : routes et guards (redirection après connexion)
- `public/scenes/` : illustrations des scènes

## Backend attendu

Le contrat complet (routes, formats, règles) est dans `docs/api-contract.md`.
L'API doit autoriser l'origine du front (CORS).