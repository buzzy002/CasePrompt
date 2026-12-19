# Fiche légale — CasePrompt

Projet scolaire (IFOSUP Wavre). Fiche du 15 décembre 2026, écrite d'après `docs/spec.md` version 1.12 (12 décembre 2026)sur le site du GitHub : https://github.com/buzzy002/CasePrompt.


Ce que la spec ne dit pas est marqué **[spec.md]** ; ce qui doit être confirmé auprès de l'équipe est marqué **[À CONFIRMER]**.

## Les cinq questions

| Question | Réponse de CasePrompt | Ce que ça déclenche | Preuve |
| --- | --- | --- | --- |
| 1. Qui édite le site ? | L'équipe CasePrompt, dans le cadre d'un projet scolaire. La spec ne prévoit ni entreprise, ni numéro d'entreprise, ni activité commerciale : aucun paiement n'est pris. La page du site est en cours de production.| Une mention de l'éditeur sur la page légale, sans mentions d'entreprise | SPEC PRIV-004 (« who runs the site (Coisne Valentin,Maes Gilles, Van der Veen Georgé,Warez Michaël) »), OPS-005, API-056 |
| 2. Que dépose ou lit le site sur l'appareil du visiteur ? | La spec ne prévoit **aucun cookie**. La connexion utilise un jeton JWT envoyé dans l'en-tête `Authorization`, valable un jour au maximum, sans jeton de rafraîchissement. L'endroit où le navigateur garde ce jeton n'est pas dans la spec **[spec.md, à confirmer avec F4]**. Les images du jeu sont servies par l'API elle-même, sans jeton. Le style du front charge la police Courier Prime depuis Google Fonts : le navigateur du visiteur contacte donc Google (hors spec) **[À CONFIRMER : héberger la police ou le déclarer]**. | Pas de bannière de cookies si aucun cookie n'est posé ; ce qui est stocké ou chargé est listé sur la page légale | SPEC API-002, SEC-006, API-040, API-041 ; `frontend/src/style.css` (ligne `@import url('https://fonts.googleapis.com/…')`) |
| 3. Quelles données sur des personnes ? | E-mail (nettoyé et en minuscules), hash du mot de passe, formule (Rookie ou Detective), date de création du compte, parties avec les textes tapés par le joueur, journal des appels au modèle (modèle, jetons, coût, durée, résultat, état HTTP). Rien d'autre n'est demandé à l'inscription. Pour limiter le nombre de requêtes, l'adresse IP du client est comptée ; la spec ne dit pas si elle est conservée **[spec.md]**. | Une politique de confidentialité, la suppression du compte à tout moment | SPEC PRIV-001, PRIV-003, API-020, API-021, API-012, SEC-001, DATA-006, `api/prisma/schema.prisma` |
| 4. Un modèle parle ou génère ? | Oui. Chaque narration est écrite par une IA, via OpenRouter ; la spec ne prévoit aucune relecture humaine. Le modèle précis vient de la variable `OPENROUTER_MODEL`, il n'est pas fixé par la spec **[À CONFIRMER : nom du modèle]**. Les textes tapés par le joueur lui sont envoyés. Aucune donnée personnelle (e-mail, identifiant de compte, identifiant de partie) n'est envoyée. Seuls des fournisseurs qui ne gardent pas les prompts sont utilisés. | Un marquage « AI-generated » sur chaque narration ; « Vous parlez à une IA » visible avant le premier message | SPEC API-053, PRIV-005, ENG-060 (`aiGenerated: true`), AI-001, AI-021, AI-031, AI-040, PRIV-002 ; **« avant le premier message » : [Spec.md]** |
| 5. Le site vend-il en ligne ? | Non. Il n'y a aucun prestataire de paiement. Les prix sont affichés (Rookie 0,00 €, Detective 4,99 €) mais **jamais prélevés**. Detective s'obtient avec un code de réduction à 100 % ou par un administrateur, et n'expire pas. La page de paiement n'a aucun champ de carte, de banque ou de facturation, et écrit « This is a school project: no payment is taken. » | Pas de règles de vente en ligne ; la page dit clairement qu'aucun paiement n'existe | SPEC OPS-005, OPS-006, OPS-007, API-026, API-056, section 0.1 (`PLAN_PREMIUM_PRICE`) |

## Tableau des traitements

La spec donne les données, la finalité et la durée. Elle ne dit pas la base légale : la colonne « Base » est une **proposition à faire valider**.

| Traitement | Données | Base (proposition) | Durée |
| --- | --- | --- | --- |
| Compte et connexion | E-mail, hash du mot de passe, rôle, formule, date de création | Exécution du service demandé | Jusqu'à la suppression du compte (PRIV-004) |
| Parties et historique | Textes tapés par le joueur, narrations, tours, objets obtenus, conditions | Exécution du service demandé | Jusqu'à la suppression du compte ; parties et textes supprimés tout de suite (PRIV-003, DATA-006) |
| Envoi des textes au modèle (OpenRouter) | Texte du joueur et contenu du cas ; ni e-mail, ni identifiant | Exécution du service demandé | Non conservé par le fournisseur (`data_collection: "deny"`, AI-040) ; non conservé par nous : le prompt et la réponse du modèle ne sont jamais écrits dans les logs (AI-051) |
| Journal des appels et des coûts | Modèle, jetons, coût, durée, résultat, état HTTP ; lien avec le compte et la partie | Intérêt légitime (suivi du budget) | Lié au compte jusqu'à sa suppression, puis conservé sans lien avec une personne ; aucune durée maximale fixée **[spec.md]** (DATA-006, PRIV-003) |
| Limitation du nombre de requêtes | Adresse IP du client (routes publiques) ou compte (autres routes) | Intérêt légitime (sécurité) | **[spec.md]** |

Le journal des appels ne contient ni prompts ni réponses du modèle (AI-051, section 5.5).

## Sécurité annoncée par la spec

- Mots de passe hachés avec l'algorithme lent par défaut, jamais en clair ni dans les logs (SEC-005, SEC-008).
- Site servi seulement en HTTPS en production (SEC-002).
- Base PostgreSQL non joignable depuis Internet (OPS-035).
- Jetons de connexion d'un jour au maximum (SEC-006).

## Promesses de la page légale et leur preuve

| Promesse faite au visiteur | Preuve dans la spec | Fichier ou issue |
| --- | --- | --- |
| « Vous pouvez supprimer votre compte à tout moment » | API-021, PRIV-003 | Route `DELETE /api/auth/me` ; page `/account` du front |
| « Vos parties et vos textes sont supprimés avec le compte » | DATA-006 | `api/prisma/schema.prisma` (suppression en cascade) |
| « Aucune donnée personnelle n'est envoyée au modèle » | AI-021, AI-031, PRIV-002 | `api/prompts/investigation.txt`, `api/prompts/resolution.txt` |
| « Les fournisseurs ne gardent pas vos textes » | AI-040 | Appel au modèle de l'API (`data_collection: "deny"`) |
| « Chaque narration est marquée générée par une IA » | API-053, PRIV-005 | Composant d'historique des tours du front |
| « Aucun paiement n'est pris » | OPS-005, API-056 | Page `/checkout` du front |
| « Ne tapez pas d'informations personnelles dans le jeu » | PRIV-004 | Page `/legal` du front |
| « Le site vous prévient avant votre premier message que vous parlez à une IA » | **aucune règle** | **Issue à ouvrir, puis règle à ajouter à la spec** |