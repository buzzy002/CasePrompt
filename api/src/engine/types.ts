import type { Constants } from '../config/config.js';

// Ids here are always the ids of the case file (`code` in the database), never database
// UUIDs (section 0, CASE-035).

export type Phase = 'INVESTIGATION' | 'RESOLUTION' | 'FINISHED';
export type Side = 'DEFENCE' | 'PROSECUTION';
export type Outcome = 'WIN' | 'MIXED' | 'LOSS';

export interface ActionData {
  readonly code: string;
  readonly description: string;
  readonly aiHint: string | null;
  /** Action ids. */
  readonly requires: readonly string[];
  /** Item ids, like the two lists below. */
  readonly requiresItems: readonly string[];
  readonly helpedBy: readonly string[];
  readonly gives: readonly string[];
  readonly result: string;
}

export interface ItemData {
  readonly code: string;
  readonly name: string;
  readonly evidence: boolean;
  readonly meaning: string | null;
  /** What the player sees of it, unlike `meaning` (CASE-046). */
  readonly description: string | null;
  readonly image: string | null;
}

export interface EndingData {
  readonly code: string;
  readonly outcome: Outcome;
  /** Item ids. */
  readonly requiresItems: readonly string[];
  readonly aiHint: string;
  readonly text: string;
}

/**
 * What the engine and the prompts need of a case (section 2.3). Full of secrets: never
 * return it to the player (ENG-061). Maps rather than plain objects, so that an id such as
 * "constructor" cannot find anything that is not in the case.
 */
export interface CaseData {
  readonly title: string;
  readonly side: Side;
  readonly actionLimit: number;
  readonly intro: string;
  readonly truth: string;
  readonly aiGuidance: string;
  readonly sceneDescription: string;
  readonly sceneDetails: readonly string[];
  readonly resolutionCharacter: string;
  readonly resolutionTone: string;
  readonly actions: ReadonlyMap<string, ActionData>;
  readonly items: ReadonlyMap<string, ItemData>;
  readonly endings: ReadonlyMap<string, EndingData>;
}

/** The state of one game (section 1.1). Never changed in place: each turn makes a new one. */
export interface GameState {
  readonly phase: Phase;
  /** Action ids, in the order they were done (ENG-003 is checked in that order). */
  readonly done: ReadonlySet<string>;
  /** Owned item ids. */
  readonly items: ReadonlySet<string>;
  /** Oldest first (DATA-020). */
  readonly conditions: readonly string[];
  readonly actionsLeft: number;
  readonly resolutionTurnsLeft: number;
  readonly endingId: string | null;
  readonly unusableAnswers: number;
  readonly startedAt: Date;
  readonly finishedAt: Date | null;
}

/** The limits of section 0.1 that the engine checks: pass `config.constants`. */
export type EngineLimits = Pick<
  Constants,
  'NARRATION_MAX' | 'CONDITION_MAX_LENGTH' | 'CONDITION_MAX_COUNT'
>;
