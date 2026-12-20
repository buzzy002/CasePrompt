import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api/index.js';
import { errorCodeOf } from '../api/errorMessages.js';
import type { ErrorCode } from '../api/types.js';
import { useAuthStore } from '../stores/auth.js';

// Starting and replaying a case are the same request, POST /api/games (ENG-080, ENG-082,
// API-022). Shared by the cases page (Start) and the games page (Play again).
export function useStartGame() {
  const router = useRouter();
  const auth = useAuthStore();

  // The error of the last attempt, shown from its code (API-051).
  const startError = ref<ErrorCode | null>(null);
  // What the player clicked (a case id, or a game id for "Play again"), while the game is
  // being created. One start at a time: every button is disabled meanwhile.
  const startingKey = ref<string | null>(null);

  async function startGame(
    caseId: string,
    key: string = caseId,
  ): Promise<void> {
    if (startingKey.value !== null) return;
    startingKey.value = key;
    startError.value = null;
    try {
      const game = await api.startGame(caseId);
      await router.push({ name: 'game', params: { gameId: game.id } });
    } catch (error) {
      // An expired session goes back to the login page (API-002).
      auth.handleApiError(error);
      startError.value = errorCodeOf(error);
    } finally {
      startingKey.value = null;
    }
  }

  return { startError, startingKey, startGame };
}
