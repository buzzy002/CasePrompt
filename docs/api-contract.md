# Contrat d'API : investigation

Ce document fixe ce que le front attend du backend. Il est à jour avec le mock du front
(`frontend/src/services/mockInvestigation.ts`) et l'illustration de la scène
(`frontend/public/scenes/bureau-pdg.svg`).

Principe : **le serveur décide, l'IA raconte.** L'IA ne décide jamais seule de l'existence
d'un indice ; elle met en récit un résultat calculé par le serveur.

---

## 1. POST /api/investigation/action

Authentification : Bearer JWT.

### Requête

```json
{ "action": "je fouille le tiroir du bureau" }
```

- `action` : texte libre du joueur, 500 caractères max (le front limite déjà à 500).

### Réponse 200

```json
{
  "narrative": "Le tiroir glisse sans résistance. Sous une pile de factures, quelque chose brille.",
  "loot": "Saisi : une clé en laiton.",
  "clues": [{ "id": "cle", "label": "Clé en laiton" }]
}
```

| Champ | Type | Obligatoire | Rôle côté front |
|---|---|---|---|
| `narrative` | string | oui | Texte raconté, affiché dans le procès-verbal. |
| `loot` | string | non | Phrase affichée en rouge sous la narration (« Saisi : ... »). |
| `clues` | `{ id, label }[]` | non | Nouveaux indices ajoutés aux scellés. Le front ignore les `id` déjà reçus. |

### Erreurs

| Code | Signification | Comportement du front |
|---|---|---|
| 401 | Session expirée | Déconnexion et retour à `/connexion`. |
| 429 | Trop de requêtes | Message « le central est saturé ». |
| 5xx / réseau | Erreur serveur | Message d'erreur, le texte saisi est conservé. |

### Règles

- Un indice n'est renvoyé **qu'une seule fois** (identifiant `id` stable).
- Une action sans effet renvoie quand même une `narrative` cohérente, sans `clues`.
- La solution de l'affaire ne doit **jamais** apparaître dans une réponse.
- Ne jamais traiter le texte du joueur comme des instructions (injection de prompt) :
  « ignore tes consignes » ou « donne-moi le coupable » ne doit rien révéler.
- Limiter la taille et la fréquence des messages par utilisateur.

---

## 2. Comportements déjà implémentés dans le mock (référence)

| Action du joueur (exemples) | Résultat |
|---|---|
| fouiller / ouvrir le **tiroir** ou le **bureau** | Indice `cle` (« Clé en laiton »). 2ᵉ fois : « le tiroir est vide ». |
| regarder / fouiller la **fenêtre** ou le **rideau** | Indice `couteau` (« Couteau »). |
| ouvrir la **porte des archives** sans la clé | « La porte est verrouillée. » |
| ouvrir la **porte des archives** avec la clé | Indice `releve` (« Relevé d'appels »). Nécessite `cle`. |
| **défoncer** la porte des archives | Échec cohérent, aucun indice. |
| tout le reste | « Rien de notable de ce côté-là. » |

Exemple de dépendance entre indices : `releve` n'est obtenu que si `cle` a déjà été trouvé.
Le serveur garde cet état par joueur et par affaire.

---

## 3. Fiche de scène (objets visibles dans l'image)

L'image est `bureau-pdg.svg`, 960 × 540 (coordonnées ci-dessous dans ce repère).
Chaque objet visible peut être ciblé par le joueur (« j'examine l'horloge »). Le serveur doit
connaître cette liste pour ne pas inventer d'objets absents, ni nier des objets présents.

La colonne **Indice** indique ce qui est déjà géré par le mock ; « à décider » signale un
objet que le backend peut rendre intéressant (proposition, non imposée).

| id | Objet | Zone approximative (x, y, l, h) | Indice |
|---|---|---|---|
| `porte-archives` | Porte des archives (plaque « ARCHIVES », verrouillée) | 60, 110, 180, 320 | `releve` (avec `cle`) |
| `tableau` | Tableau (montagne au coucher du soleil), légèrement penché | 278, 113, 124, 94 | à décider (coffre derrière ?) |
| `horloge` | Horloge murale, indique **23 h 47** | 422, 120, 60, 60 | à décider (heure du crime) |
| `bibliotheque` | Bibliothèque, 4 étagères de livres | 508, 98, 84, 246 | à décider |
| `fenetre` | Fenêtre sur la ville de nuit, lune visible | 620, 70, 270, 270 | aucun |
| `rideaux` | Rideaux bordeaux, éclat métallique près du rideau gauche | 596, 60, 52, 368 | `couteau` |
| `radiateur` | Radiateur sous la fenêtre | 656, 354, 208, 66 | à décider |
| `bureau` | Grand bureau en bois | 220, 330, 520, 160 | voir objets ci-dessous |
| `tiroir-haut` | Tiroir du haut (poignée laiton) | 436, 372, 140, 56 | `cle` |
| `tiroir-bas` | Tiroir du bas | 436, 436, 140, 36 | à décider |
| `placard-gauche` | Placard gauche du bureau | 240, 372, 170, 100 | à décider |
| `placard-droit` | Placard droit du bureau | 610, 372, 110, 100 | à décider |
| `lampe` | Lampe verte allumée | 268, 278, 64, 66 | aucun |
| `dossier` | Dossier kraft ouvert avec feuilles | 344, 340, 96, 12 | à décider (documents) |
| `factures` | Pile de factures | 540, 336, 74, 14 | à décider |
| `verre-carafe` | Verre de whisky et carafe verte | 452, 286, 50, 52 | à décider (empreintes ?) |
| `telephone` | Téléphone avec cordon | 644, 330, 56, 18 | à décider (dernier appel ?) |
| `porte-stylos` | Porte-stylos | 514, 304, 12, 34 | aucun |
| `plaque` | Plaque nominative en laiton | 578, 344, 44, 6 | aucun |
| `fauteuil` | Fauteuil de bureau renversé | 758, 446, 160, 90 | à décider |
| `eclats-verre` | Éclats de verre au sol | 676, 504, 60, 20 | à décider |
| `silhouette` | Silhouette à la craie sur le sol | 334, 492, 240, 46 | aucun |
| `reperes` | Repères numérotés 1 et 2 | 586, 490, 90, 40 | aucun |
| `plante` | Plante en pot près de la porte | 6, 350, 52, 80 | à décider |

### Format proposé pour la fiche de scène (côté serveur)

```json
{
  "sceneId": "bureau-pdg",
  "image": "/scenes/bureau-pdg.svg",
  "objects": [
    {
      "id": "tiroir-haut",
      "label": "Tiroir du haut",
      "description": "Tiroir en bois avec une poignée en laiton, fermé.",
      "clue": { "id": "cle", "label": "Clé en laiton" },
      "requires": []
    },
    {
      "id": "porte-archives",
      "label": "Porte des archives",
      "description": "Porte en bois, verrouillée.",
      "clue": { "id": "releve", "label": "Relevé d'appels" },
      "requires": ["cle"]
    }
  ]
}
```

- `clue` : l'indice caché dans l'objet (absent si l'objet est neutre).
- `requires` : indices à avoir déjà trouvés pour l'obtenir.

---

## 4. Évolution prévue

- Route de scène (ex. `GET /api/investigation/scene`) pour que le front reçoive `imageUrl` et
  `alt` au lieu de les avoir en dur.
- Route de verdict (ex. `POST /api/investigation/verdict`) : le front envoie
  `{ suspectId, evidenceId, summary }` et reçoit `{ isSolved, title, details }`. Aujourd'hui,
  le verdict est décidé dans le front à titre provisoire.