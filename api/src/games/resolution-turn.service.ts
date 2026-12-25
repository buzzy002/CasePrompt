import { Injectable } from '@nestjs/common';
import { PromptRenderer } from '../ai/prompt.renderer.js';
import { AppConfig } from '../config/config.js';
import type { ResolutionAnswer } from '../engine/answer.schemas.js';
import { applyResolution } from '../engine/apply-turn.js';
import { isFinalTurn, reachableEndings } from '../engine/game-state.js';
import { validateResolutionAnswer } from '../engine/validate-answer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GameStateRepository } from './game-state.repository.js';
import { toTurnResult, type TurnResult } from './mappers.js';
import { ModelCallService } from './model-call.service.js';
import { TurnCommitService } from './turn-commit.service.js';
import { TurnGuardService, type TurnContext } from './turn-guard.service.js';

/** A resolution turn: the trial (section 1.4, API-023). */
@Injectable()
export class ResolutionTurnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly guard: TurnGuardService,
    private readonly games: GameStateRepository,
    private readonly renderer: PromptRenderer,
    private readonly model: ModelCallService,
    private readonly turns: TurnCommitService,
  ) {}

  /**
   * `text` is the player's text, trimmed and already checked (ENG-021). Runs the
   * checks of 1.3 with the turn lock held (ENG-070), then: reachable endings
   * (ENG-071), prompt (AI-030, AI-012), one model call with those ids (AI-041,
   * AI-043), validation (ENG-073, ENG-074), call log row (OPS-010), and the effects
   * in one transaction (ENG-076). A failure follows ENG-040 to ENG-043 (ENG-075).
   * Returns the TurnResult of 5.3 (ENG-077).
   */
  play(userId: string, gameId: string, text: string): Promise<TurnResult> {
    return this.guard.withTurnLock(
      userId,
      gameId,
      'RESOLUTION',
      async (context) => {
        const answer = await this.askModel(userId, context, text);
        return this.commit(context, text, answer);
      },
    );
  }

  private async askModel(
    userId: string,
    context: TurnContext,
    text: string,
  ): Promise<ResolutionAnswer> {
    const { state, caseData, gameId } = context;
    const constants = this.config.constants;
    // ENG-071: never empty, a case has an ending that requires nothing (CASE-027).
    const reachable = reachableEndings(caseData, state)
      .map((ending) => ending.code)
      .sort();
    const isFinal = isFinalTurn(state); // ENG-072
    // AI-030: the turns of the resolution only.
    const history = await this.games.loadHistory(
      this.prisma,
      gameId,
      'RESOLUTION',
      constants.HISTORY_WINDOW,
    );
    return this.model.call(
      { userId, context },
      {
        phase: 'RESOLUTION',
        system: this.renderer.renderResolution(caseData, state, history),
        // AI-012: cleaned and wrapped; the Turn keeps the text as typed (ENG-021).
        user: this.renderer.buildUserMessage(text),
        allowedIds: reachable,
        nullAllowed: !isFinal, // AI-043
        isFinalTurn: isFinal,
      },
      (raw) =>
        validateResolutionAnswer(raw, {
          reachable, // ENG-073: the ids sent in this turn
          isFinal, // ENG-074
          limits: constants,
        }),
    );
  }

  /** ENG-076, in the transaction of TurnCommitService (ENG-044). */
  private async commit(
    context: TurnContext,
    text: string,
    answer: ResolutionAnswer,
  ): Promise<TurnResult> {
    const { gameId, caseId, state, caseData } = context;
    const next = applyResolution(state, answer, caseData, new Date());
    const ending =
      next.endingId === null
        ? null
        : (caseData.endings.get(next.endingId) ?? null);

    const number = await this.turns.commit(
      context,
      { phase: 'RESOLUTION', playerText: text, narration: answer.narration },
      {
        resolutionTurnsLeft: next.resolutionTurnsLeft,
        phase: next.phase,
        finishedAt: next.finishedAt,
      },
      async (tx) => {
        if (ending !== null) {
          // DATA-005: the ending row of the game's own case.
          const row = await tx.ending.findUniqueOrThrow({
            where: { caseId_code: { caseId, code: ending.code } },
            select: { id: true },
          });
          await tx.game.update({
            where: { id: gameId },
            data: { endingId: row.id },
          });
        }
        return null; // DATA-021: a resolution turn has no action
      },
    );

    return toTurnResult({
      turn: {
        number,
        phase: 'RESOLUTION',
        playerText: text,
        narration: answer.narration,
        action: null,
      },
      itemsGained: [], // 5.3: always empty in the resolution
      game: {
        phase: next.phase,
        actionsLeft: next.actionsLeft,
        resolutionTurnsLeft: next.resolutionTurnsLeft,
      },
      ending, // ENG-077: set only when this turn finished the game
    });
  }
}
