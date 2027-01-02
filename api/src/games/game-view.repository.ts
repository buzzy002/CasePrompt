import { Injectable } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import type { Db } from './game-state.repository.js';
import { type GameView, toGameView } from './mappers.js';

/** Reads the GameView of a game (ENG-081). Never calls the model (ENG-092). */
@Injectable()
export class GameViewRepository {
  constructor(private readonly config: AppConfig) {}

  async load(db: Db, gameId: string): Promise<GameView> {
    const game = await db.game.findUniqueOrThrow({
      where: { id: gameId },
      select: {
        id: true,
        phase: true,
        actionsLeft: true,
        resolutionTurnsLeft: true,
        unusableAnswers: true,
        startedAt: true,
        finishedAt: true,
        case: {
          select: {
            id: true,
            title: true,
            side: true,
            actionLimit: true,
            intro: true,
            sceneImage: true,
            resolutionCharacter: true,
            resolutionImage: true,
          },
        },
        items: {
          select: {
            gainedAt: true,
            item: {
              select: {
                code: true,
                name: true,
                evidence: true,
                description: true,
                image: true,
              },
            },
          },
        },
        turns: {
          select: {
            number: true,
            phase: true,
            playerText: true,
            narration: true,
            action: { select: { result: true } },
          },
        },
        ending: { select: { code: true, outcome: true, text: true } },
      },
    });
    return toGameView(game, this.config.constants);
  }
}
