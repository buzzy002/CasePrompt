export interface Clue {
  id: string;
  label: string;
}

export interface ActionResponse {
  narrative: string;
  loot?: string;
  clues?: Clue[];
}

// Indices déjà trouvés (simule l'état de l'affaire côté serveur)
const found = new Set<string>();

export function resetMockInvestigation() {
  found.clear();
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Simule la réponse du serveur : l'IA raconte, le "code" décide des indices
export async function mockDetectiveAction(
  action: string,
): Promise<ActionResponse> {
  await wait(600);
  const text = action.toLowerCase();
  const search = /fouill|ouvr|examin|cherch|inspect|regard|explor/.test(text);

  // Tiroir du bureau -> clé en laiton
  if (/tiroir|bureau/.test(text) && search) {
    if (found.has('cle')) {
      return { narrative: 'Le tiroir est vide : vous avez déjà tout pris.' };
    }
    found.add('cle');
    return {
      narrative:
        'Le tiroir glisse sans résistance. Sous une pile de factures, quelque chose brille.',
      loot: 'Saisi : une clé en laiton.',
      clues: [{ id: 'cle', label: 'Clé en laiton' }],
    };
  }

  // Fenêtre / rideaux -> couteau
  if (/fen[eê]tre|rideau/.test(text) && search) {
    if (found.has('couteau')) {
      return { narrative: "Il ne reste rien d'autre derrière le rideau." };
    }
    found.add('couteau');
    return {
      narrative:
        'Derrière le rideau, un éclat métallique : un couteau a glissé contre la plinthe.',
      loot: 'Saisi : un couteau.',
      clues: [{ id: 'couteau', label: 'Couteau' }],
    };
  }

  // Porte des archives
  if (/archives|porte/.test(text)) {
    if (/d[eé]fonc|enfonc|casse|force/.test(text)) {
      return {
        narrative:
          "Vous prenez votre élan... mais votre cheville vous lâche avant l'impact. La porte n'a même pas tremblé.",
      };
    }
    if (/\bcl[eé]s?(?![a-zà-ÿ])|ouvr|d[eé]verrouill/.test(text)) {
      if (!found.has('cle')) {
        return {
          narrative: 'La porte est verrouillée. Il vous faudrait une clé.',
        };
      }
      if (found.has('releve')) {
        return {
          narrative:
            'Les archives sont déjà vidées de ce qui vous intéressait.',
        };
      }
      found.add('releve');
      return {
        narrative:
          "La clé tourne. Dans un classeur, un relevé d'appels de la nuit du crime.",
        loot: "Saisi : un relevé d'appels.",
        clues: [{ id: 'releve', label: "Relevé d'appels" }],
      };
    }
    return { narrative: 'La porte des archives est fermée à clé.' };
  }

  return { narrative: 'Rien de notable de ce côté-là.' };
}
