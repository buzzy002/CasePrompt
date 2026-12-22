import { Injectable, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { cleanPlayerText } from '../ai/player-text.js';
import { text } from '../common/text.js';
import { validationException } from '../common/validation.pipe.js';
import { AppConfig } from '../config/config.js';

/** The body of both turn routes (5.4). */
export interface TurnBody {
  /** As typed, trimmed (ENG-021): the Turn stores it so. */
  text: string;
}

/**
 * ENG-000, ENG-021: `{ text }` and nothing else; any other key (state, history,
 * items…) gives 400 VALIDATION_FAILED and is never read. The text, trimmed, is 1 to
 * PLAYER_TEXT_MAX characters, measured as typed, before the cleaning of AI-012; a
 * text that is empty once cleaned is refused too.
 */
export function turnBodySchema(playerTextMax: number) {
  return z.strictObject({
    text: text({ min: 1, max: playerTextMax }).refine(
      (value) => value === '' || cleanPlayerText(value).trim() !== '',
      { message: 'Must not be empty once <player> tags are removed.' },
    ),
  });
}

/**
 * Validates the body of a turn (1.3, step 3), before ownership and the lock, so a bad
 * text never reaches the model. A pipe rather than `@Body({ schema })`, because the
 * limit is read from the config module (section 0.1).
 */
@Injectable()
export class TurnBodyPipe implements PipeTransform<unknown, TurnBody> {
  private readonly schema: ReturnType<typeof turnBodySchema>;

  constructor(config: AppConfig) {
    this.schema = turnBodySchema(config.constants.PLAYER_TEXT_MAX);
  }

  transform(value: unknown): TurnBody {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw validationException(result.error.issues);
    }
    return result.data;
  }
}
