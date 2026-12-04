<script setup lang="ts">
import { ref, computed, nextTick, watch, onMounted, onBeforeUnmount } from 'vue';
import { isAxiosError } from 'axios';
import { sendDetectiveAction, resetInvestigationMock } from '../services/api';
import BaseButton from '../components/common/BaseButton.vue';
import PaperCard from '../components/common/PaperCard.vue';

interface PvEntry {
  id: number;
  playerAction: string;
  iaNarrative: string;
  lootFound?: string;
}

interface VerdictResult {
  isSolved: boolean;
  title: string;
  details: string;
}

interface Seal {
  id: string;
  label: string;
  checked: boolean;
}

// Scène affichée (provisoire : sera fournie par l'API quand le backend sera prêt)
const scene = {
  imageUrl: '/scenes/bureau-pdg.svg',
  alt: "Bureau du PDG de nuit : grand bureau en bois avec une lampe, un verre et une carafe, un dossier et un téléphone ; porte des archives, bibliothèque, tableau et horloge au mur ; fenêtre sur la ville avec des rideaux ; fauteuil renversé et silhouette à la craie sur le sol.",
};
const imageFailed = ref(false);

// Gestion des onglets
const activeTab = ref<'investigation' | 'resolution'>('investigation');

// État de l'enquête & saisie
const declaration = ref('');
const isLoading = ref(false);
const pvScrollContainer = ref<HTMLElement | null>(null);

// Pièces à conviction / Scellés : démarrent vides, alimentées par les indices trouvés
const scelles = ref<Seal[]>([]);

// Suspects identifiés dans l'affaire N°001
const suspects = ref([
  {
    id: 'adjointe',
    name: 'Claire Delmas (Directrice adjointe)',
    motive: 'Accès aux comptes occultes de la holding',
  },
  {
    id: 'vigile',
    name: 'Marc Vasseur (Chef de la sécurité)',
    motive: 'Présent sur la passerelle au moment de la panne',
  },
  {
    id: 'rival',
    name: 'Julien Meyer (Associé évincé)',
    motive: 'Menacé de faillite par la victime',
  },
]);

// Formulaire d'accusation
const accusation = ref({
  suspectId: '',
  weapon: '',
  motiveSummary: '',
});

// Résultat du verdict
const verdict = ref<VerdictResult | null>(null);
const isSubmittingVerdict = ref(false);

// Historique dynamique du procès-verbal
const history = ref<PvEntry[]>([
  {
    id: 1,
    playerAction: "j'entre dans le bureau.",
    iaNarrative:
      "Le bureau est silencieux. Un grand bureau en bois, une porte d'archives au fond, la ville qui scintille derrière la fenêtre. À vous de chercher.",
  },
]);

// Prochain identifiant d'entrée du PV
let nextId = 2;

// Délai de "délibération" : nettoyé si on quitte la page
let verdictTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(verdictTimer));

// Une nouvelle enquête repart de zéro (le faux serveur aussi)
onMounted(() => resetInvestigationMock());

// Auto-scroll du PV dès que l'historique grandit
watch(
  history,
  async () => {
    await nextTick();
    if (pvScrollContainer.value) {
      pvScrollContainer.value.scrollTop = pvScrollContainer.value.scrollHeight;
    }
  },
  { deep: true },
);

// Formatage de la date du jour
const formattedDate = computed(() => {
  return new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
});

// Message adapté au type d'erreur
function describeError(err: unknown): string {
  if (isAxiosError(err)) {
    if (!err.response) {
      return '[Liaison radio interrompue : impossible de joindre le central]';
    }
    if (err.response.status === 429) {
      return '[Le central est saturé : réessayez dans un instant]';
    }
  }
  return "[Le central a rencontré une erreur : votre déclaration n'a pas été enregistrée]";
}

// Envoi d'une déclaration d'action
async function submitDeclaration() {
  const actionText = declaration.value.trim();
  if (!actionText || isLoading.value) return;

  isLoading.value = true;

  try {
    const data = await sendDetectiveAction(actionText);

    // Les nouveaux indices rejoignent les scellés (sans doublon)
    data.clues?.forEach((clue) => {
      if (!scelles.value.some((s) => s.id === clue.id)) {
        scelles.value.push({ id: clue.id, label: clue.label, checked: false });
      }
    });

    history.value.push({
      id: nextId++,
      playerAction: actionText,
      iaNarrative: data.narrative,
      lootFound: data.loot,
    });
    // On ne vide le champ qu'en cas de succès : le texte n'est pas perdu si ça échoue
    declaration.value = '';
  } catch (err) {
    history.value.push({
      id: nextId++,
      playerAction: actionText,
      iaNarrative: describeError(err),
    });
  } finally {
    isLoading.value = false;
  }
}

// Soumission du réquisitoire au procureur
async function submitAccusation() {
  if (!accusation.value.suspectId || !accusation.value.weapon) return;

  isSubmittingVerdict.value = true;

  verdictTimer = setTimeout(() => {
    isSubmittingVerdict.value = false;

    // Scénario : Claire Delmas avec le couteau (provisoire : sera jugé par le serveur)
    if (
      accusation.value.suspectId === 'adjointe' &&
      accusation.value.weapon === 'couteau'
    ) {
      verdict.value = {
        isSolved: true,
        title: 'AFFAIRE RÉSOLUE',
        details:
          'Vos preuves concordent parfaitement. Les empreintes sur le couteau et le relevé des appels accablent Claire Delmas. Le mandat de dépôt est signé.',
      };
    } else {
      verdict.value = {
        isSolved: false,
        title: 'CLASSÉ SANS SUITE / ERREUR JUDICIAIRE',
        details:
          "Le juge d'instruction rejette votre réquisitoire : faisceau de présomptions insuffisant ou pièce à conviction non concordante. Le suspect est relâché faute de preuves formelles.",
      };
    }
  }, 1000);
}

function reopenCase() {
  verdict.value = null;
  activeTab.value = 'investigation';
}
</script>

<template>
  <main class="w-[95%] max-w-[1400px] mx-auto my-3 mb-10 relative font-mono">
    <!-- Onglets du dossier kraft -->
    <div class="flex gap-1" role="tablist" aria-label="Sections du dossier">
      <button
        id="tab-investigation"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'investigation'"
        aria-controls="dossier-panel"
        class="border-none py-2 px-4 sm:px-6 text-sm cursor-pointer rounded-t-md transition-colors"
        :class="
          activeTab === 'investigation'
            ? 'bg-[#dec594] font-bold text-[#141414]'
            : 'bg-[#cbb384] text-[#2b251d] hover:bg-[#dec594]'
        "
        @click="activeTab = 'investigation'"
      >
        AFFAIRE N°001
      </button>
      <button
        id="tab-resolution"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'resolution'"
        aria-controls="dossier-panel"
        class="border-none py-2 px-4 sm:px-6 text-sm cursor-pointer rounded-t-md transition-colors"
        :class="
          activeTab === 'resolution'
            ? 'bg-[#dec594] font-bold text-[#141414]'
            : 'bg-[#cbb384] text-[#2b251d] hover:bg-[#dec594]'
        "
        @click="activeTab = 'resolution'"
      >
        Résolution
      </button>
    </div>

    <!-- CORPS DU DOSSIER KRAFT -->
    <div
      id="dossier-panel"
      role="tabpanel"
      :aria-labelledby="`tab-${activeTab}`"
      class="bg-[#dec594] rounded-tr-xl rounded-b-xl p-4 sm:p-7 lg:p-8 grid grid-cols-1 lg:grid-cols-[1fr_390px] gap-6 lg:gap-9 shadow-2xl relative lg:min-h-[640px]"
    >
      <!-- ================= VUE 1 : ENQUÊTE EN COURS ================= -->
      <template v-if="activeTab === 'investigation'">
        <div class="flex flex-col">
          <div class="flex justify-between items-start mb-5">
            <div>
              <p class="text-sm text-[#4b4132] mb-1">
                Bureau du PDG · nuit du {{ formattedDate }}
              </p>
              <h1 class="text-3xl font-normal tracking-tight m-0">
                Mort au dernier étage
              </h1>
            </div>
            <div
              class="border-2 border-stamp-dark text-stamp-dark px-3.5 py-1.5 text-base font-bold rotate-3 tracking-widest rounded-sm"
            >
              EN COURS
            </div>
          </div>

          <!-- Image de la scène (repli sur un texte si elle ne charge pas) -->
          <div
            class="bg-[#12100e] rounded border-2 border-[#4a3e2e] overflow-hidden"
          >
            <img
              v-if="!imageFailed"
              :src="scene.imageUrl"
              :alt="scene.alt"
              class="w-full h-auto max-h-[480px] object-contain mx-auto"
              @error="imageFailed = true"
            />
            <div
              v-else
              class="min-h-[240px] sm:min-h-[480px] flex items-center justify-center p-6 sm:p-10"
            >
              <div class="text-[#d1b88a] text-center max-w-[520px]">
                <p class="text-lg mb-3">[ Image de la scène ]</p>
                <p class="text-sm leading-relaxed opacity-90">
                  {{ scene.alt }}
                </p>
              </div>
            </div>
          </div>

          <div class="mt-6">
            <h3 class="text-base font-normal mb-3">Scellés & Pièces saisies</h3>
            <div class="flex gap-3 flex-wrap">
              <p
                v-if="scelles.length === 0"
                class="text-xs text-[#574b3a] py-1.5"
              >
                Aucune pièce saisie pour le moment.
              </p>

              <label
                v-for="item in scelles"
                :key="item.id"
                class="bg-white rounded-full py-1.5 px-4 flex items-center gap-2 text-xs font-bold cursor-pointer shadow-sm focus-within:ring-2 focus-within:ring-noir"
              >
                <input
                  type="checkbox"
                  v-model="item.checked"
                  class="sr-only"
                />
                <span
                  class="w-3 h-3 border border-[#222] rounded-full inline-block"
                  :class="{ 'bg-[#222]': item.checked }"
                  aria-hidden="true"
                ></span>
                <span>{{ item.label }}</span>
              </label>

              <div
                class="border border-dashed border-[#73644f] rounded-full py-1.5 px-4 text-xs text-[#574b3a]"
              >
                + Indices à découvrir
              </div>
            </div>
          </div>
        </div>

        <!-- Procès-Verbal -->
        <aside class="relative">
          <PaperCard
            class="h-full flex flex-col justify-between min-h-[420px] lg:min-h-[600px] lg:rotate-[0.8deg]"
          >
            <h2 class="text-center text-lg tracking-widest my-2 mb-5">
              PROCÈS-VERBAL
            </h2>

            <div
              ref="pvScrollContainer"
              role="log"
              aria-live="polite"
              aria-label="Procès-verbal"
              class="flex-grow text-xs leading-relaxed overflow-y-auto max-h-[360px] sm:max-h-[480px] scroll-smooth pr-1"
            >
              <div v-for="entry in history" :key="entry.id" class="mb-5">
                <p><strong>— Vous :</strong> {{ entry.playerAction }}</p>
                <p class="my-2 text-[#333]">{{ entry.iaNarrative }}</p>
                <p v-if="entry.lootFound" class="text-stamp-dark font-bold">
                  {{ entry.lootFound }}
                </p>
              </div>

              <div v-if="isLoading" class="mb-5 italic text-[#666]">
                Enregistrement de la déposition...
              </div>

              <div
                class="inline-block border border-stamp-dark text-stamp-dark text-[10px] px-2 py-0.5 -rotate-6 tracking-wide mt-2"
              >
                RÉDIGÉ PAR IA
              </div>
            </div>

            <div class="border-t border-dashed border-[#888] pt-3.5 mt-4">
              <label for="declaration" class="block text-xs font-bold mb-2"
                >Déclaration suivante :</label
              >
              <div class="flex gap-2 items-end">
                <input
                  id="declaration"
                  type="text"
                  v-model="declaration"
                  maxlength="500"
                  placeholder="J'examine l'armoire..."
                  :disabled="isLoading"
                  @keyup.enter="submitDeclaration"
                  class="flex-grow bg-transparent border-b-2 border-noir p-1.5 text-xs outline-none focus:border-stamp transition-colors"
                />
                <BaseButton
                  :disabled="isLoading"
                  @click="submitDeclaration"
                  class="text-xs py-1.5 px-3"
                >
                  {{ isLoading ? '...' : 'Signer' }}
                </BaseButton>
              </div>
            </div>
          </PaperCard>
        </aside>
      </template>

      <!-- ================= VUE 2 : RÉSOLUTION DU DOSSIER ================= -->
      <template v-else>
        <div class="col-span-full flex justify-center items-start py-2">
          <div class="w-full max-w-[800px]">
            <PaperCard>
              <!-- 2A : Formulaire -->
              <div v-if="!verdict">
                <div class="text-center mb-8 border-b-2 border-noir pb-4">
                  <p class="text-xs tracking-widest text-[#635747] mb-1">
                    TRIBUNAL DE GRANDE INSTANCE // SECTION CRIMINELLE
                  </p>
                  <h2 class="text-2xl tracking-wide mb-2">
                    RÉQUISITOIRE DE CLÔTURE
                  </h2>
                  <p class="text-xs text-[#4a4034]">
                    Désignez le présumé coupable et formulez vos conclusions
                    motivées.
                  </p>
                </div>

                <form
                  @submit.prevent="submitAccusation"
                  class="flex flex-col gap-6"
                >
                  <div class="flex flex-col gap-2">
                    <label for="accusation-suspect" class="text-xs font-bold"
                      >1. Suspect déféré devant la justice :</label
                    >
                    <select
                      id="accusation-suspect"
                      v-model="accusation.suspectId"
                      required
                      class="bg-[#f3eedf] border border-[#73644f] p-2.5 text-sm outline-none rounded-sm"
                    >
                      <option value="" disabled>
                        Sélectionnez un suspect interrogé...
                      </option>
                      <option v-for="s in suspects" :key="s.id" :value="s.id">
                        {{ s.name }} (Mobile : {{ s.motive }})
                      </option>
                    </select>
                  </div>

                  <div class="flex flex-col gap-2">
                    <label for="accusation-weapon" class="text-xs font-bold"
                      >2. Pièce à conviction décisive :</label
                    >
                    <select
                      id="accusation-weapon"
                      v-model="accusation.weapon"
                      required
                      :disabled="scelles.length === 0"
                      class="bg-[#f3eedf] border border-[#73644f] p-2.5 text-sm outline-none rounded-sm disabled:opacity-60"
                    >
                      <option value="" disabled>
                        {{
                          scelles.length
                            ? 'Associez un scellé découvert sur les lieux...'
                            : "Aucune pièce saisie : poursuivez l'enquête."
                        }}
                      </option>
                      <option
                        v-for="item in scelles"
                        :key="item.id"
                        :value="item.id"
                      >
                        {{ item.label }}
                      </option>
                    </select>
                  </div>

                  <div class="flex flex-col gap-2">
                    <label for="accusation-summary" class="text-xs font-bold"
                      >3. Synthèse des charges :</label
                    >
                    <textarea
                      id="accusation-summary"
                      v-model="accusation.motiveSummary"
                      rows="4"
                      placeholder="Expliquez comment le suspect a pu pénétrer dans le bureau et dissimuler son geste..."
                      required
                      class="bg-[#f3eedf] border border-[#73644f] p-2.5 text-sm outline-none rounded-sm resize-y"
                    ></textarea>
                  </div>

                  <div class="flex justify-center mt-3">
                    <BaseButton
                      type="submit"
                      variant="danger"
                      :disabled="isSubmittingVerdict || scelles.length === 0"
                      class="py-3 px-8 text-sm uppercase tracking-wider"
                    >
                      {{
                        isSubmittingVerdict
                          ? 'Délibération du Procureur...'
                          : 'Transmettre au Parquet'
                      }}
                    </BaseButton>
                  </div>
                </form>
              </div>

              <!-- 2B : Affichage du Verdict -->
              <div v-else class="text-center py-6">
                <div
                  class="inline-block py-2 px-6 text-xl font-bold tracking-widest mb-6"
                  :class="
                    verdict.isSolved
                      ? 'border-4 border-green-700 text-green-700 -rotate-2'
                      : 'border-4 border-stamp text-stamp rotate-2'
                  "
                >
                  {{ verdict.title }}
                </div>

                <h3 class="text-lg font-bold mb-3">
                  {{
                    verdict.isSolved
                      ? "Rapport d'inculpation confirmé"
                      : 'Classement sans suite prononcé'
                  }}
                </h3>

                <p
                  class="text-sm leading-relaxed text-[#332d27] max-w-[600px] mx-auto mb-8"
                >
                  {{ verdict.details }}
                </p>

                <div>
                  <BaseButton @click="reopenCase" variant="primary">
                    {{
                      verdict.isSolved
                        ? 'Réexaminer les archives'
                        : "Rouvrir l'instruction"
                    }}
                  </BaseButton>
                </div>
              </div>
            </PaperCard>
          </div>
        </div>
      </template>
    </div>
  </main>
</template>