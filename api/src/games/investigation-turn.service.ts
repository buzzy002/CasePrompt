import { Injectable, Logger } from '@nestjs/common';
import { PromptRenderer } from '../ai/prompt.renderer.js';
import { errorName } from '../common/error-name.js';
import { AppException } from '../common/errors.js';
import { AppConfig } from '../config/config.js';
import { applyInvestigation } from '../engine/apply-turn.js';
import { availableActions } from '../engine/game-state.js';
import { validateInvestigationAnswer } from '../engine/validate-answer.js';
import type { InvestigationAnswer } from '../engine/answer.schemas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GameStateRepository } from './game-state.repository.js';
import { toTurnResult, type TurnResult } from './mappers.js';
import { ModelCallService } from './model-call.service.js';
import { TurnGuardService, type TurnContext } from './turn-guard.service.js';

/** The turn was discarded: its lock was taken over, or its game deleted (ENG-044). */
class TurnDiscardedError extends Error {
  constructor() {
    super('The turn no longer holds its game lock.');
    this.name = 'TurnDiscardedError';
  }
}

/** An investigation turn (section 1.3, API-023). */
@Injectable()
export class InvestigationTurnService {
  private readonly logger = new Logger('InvestigationTurn');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly guard: TurnGuardService,
    private readonly games: GameStateRepository,
    private readonly renderer: PromptRenderer,
    private readonly model: ModelCallService,
  ) {}

  /**
   * `text` is the player's text, trimmed and already checked (ENG-021). Runs the
   * checks of 1.3 with the turn lock held (E5), then: available actions (ENG-024),
   * prompt (AI-020, AI-012), one model call with those ids (AI-041), validation
   * (ENG-030 to ENG-035), call log row (OPS-010), and the effects in one transaction
   * (ENG-050 to ENG-055). Returns the TurnResult of 5.3.
   */
  play(userId: string, gameId: string, text: string): Promise<TurnResult> {
    return this.guard.withTurnLock(
      userId,
      gameId,
      'INVESTIGATION',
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
  ): Promise<InvestigationAnswer> {
    const { state, caseData, gameId } = context;
    const constants = this.config.constants;
    // ENG-024, ENG-025: only the available set may be triggered; ENG-026: it may be empty.
    const available = availableActions(caseData, state)
      .map((action) => action.code)
      .sort();
    const history = await this.games.loadHistory(
      this.prisma,
      gameId,
      'INVESTIGATION',
      constants.HISTORY_WINDOW,
    );
    return this.model.call(
      { userId, context },
      {
        phase: 'INVESTIGATION',
        system: this.renderer.renderInvestigation(caseData, state, history),
        // AI-012: cleaned and wrapped; the Turn keeps the text as typed (ENG-021).
        user: this.renderer.buildUserMessage(text),
        allowedIds: available,
        nullAllowed: true,
        isFinalTurn: false,
      },
      (raw) =>
        validateInvestigationAnswer(raw, {
          available, // ENG-031: the ids sent in this turn
          conditions: state.conditions,
          limits: constants,
        }),
    );
  }

  /**
   * ENG-050 to ENG-055 in one transaction. Every write is conditioned on the turn
   * still holding its lock, so a turn whose lock was taken over, or whose user was
   * deleted with the game (ENG-044), is discarded. The lock is released in the same
   * transaction, so it cannot outlive a committed turn. If the transaction fails: 500
   * INTERNAL_ERROR, the state is unchanged, and the call log row keeps
   * `success = true` (ENG-044), since it was written before.
   */
  private async commit(
    context: TurnContext,
    text: string,
    answer: InvestigationAnswer,
  ): Promise<TurnResult> {
    const { gameId, caseId, state, caseData, claimedAt } = context;
    const effects = applyInvestigation(state, answer, caseData);
    const action =
      effects.actionCode === null
        ? null
        : (caseData.actions.get(effects.actionCode) ?? null);
    const now = new Date();

    let number: number;
    try {
      number = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.game.updateMany({
          where: { id: gameId, turnStartedAt: claimedAt },
          data: {
            actionsLeft: effects.state.actionsLeft, // ENG-052
            phase: effects.state.phase, // ENG-054
            turnStartedAt: null, // DATA-009
          },
        });
        if (claimed.count === 0) {
          throw new TurnDiscardedError();
        }

        let actionId: string | null = null;
        if (action !== null) {
          // ENG-050: the action joins `done`, its new items join `items`.
          const row = await tx.action.findUniqueOrThrow({
            where: { caseId_code: { caseId, code: action.code } },
            select: { id: true },
          });
          actionId = row.id;
          await tx.gameAction.create({
            data: { gameId, actionId, doneAt: now },
          });
          if (effects.itemsGained.length > 0) {
            const items = await tx.item.findMany({
              where: { caseId, code: { in: effects.itemsGained } },
              select: { id: true },
            });
            await tx.gameItem.createMany({
              data: items.map((item) => ({
                gameId,
                itemId: item.id,
                gainedAt: now,
              })),
            });
          }
        }

        // ENG-051: removal first, then the new condition at the end (DATA-020).
        if (answer.removed_condition !== null) {
          await tx.condition.deleteMany({
            where: { gameId, text: answer.removed_condition },
          });
        }
        if (answer.new_condition !== null) {
          const last = await tx.condition.aggregate({
            where: { gameId },
            _max: { position: true },
          });
          await tx.condition.create({
            data: {
              gameId,
              text: answer.new_condition,
              position: (last._max.position ?? 0) + 1,
            },
          });
        }

        // ENG-053, ENG-055: numbered across both phases, failed attempts excluded.
        const previous = await tx.turn.aggregate({
          where: { gameId },
          _max: { number: true },
        });
        const turnNumber = (previous._max.number ?? 0) + 1;
        await tx.turn.create({
          data: {
            gameId,
            number: turnNumber,
            phase: 'INVESTIGATION',
            playerText: text,
            narration: answer.narration,
            actionId,
          },
        });
        return turnNumber;
      });
    } catch (error) {
      // AI-051: never the error's message, it may quote the player's text.
      this.logger.error(
        `Turn transaction failed: game ${gameId}, ${errorName(error)}`,
      );
      throw new AppException('INTERNAL_ERROR', 'Internal server error.');
    }

    return toTurnResult({
      turn: {
        number,
        phase: 'INVESTIGATION',
        playerText: text,
        narration: answer.narration,
        action,
      },
      itemsGained: effects.itemsGained.map((id) => caseData.items.get(id)!),
      game: {
        phase: effects.state.phase,
        actionsLeft: effects.state.actionsLeft,
        resolutionTurnsLeft: effects.state.resolutionTurnsLeft,
      },
      ending: null,
    });
  }
}
