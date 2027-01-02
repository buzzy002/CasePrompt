// API-004, ENG-061: the explicit mappings to the shapes of section 5.3. Each is
// built field by field, as an allowlist: a field not written here never reaches
// the player.
import type { Constants } from '../config/config.js';
import type { Outcome, Phase, Side } from '../generated/prisma/enums.js';

/** `CaseView` of 5.3. */
export interface CaseView {
  id: string;
  title: string;
  side: Side;
  actionLimit: number;
  intro: string;
  sceneImage: string;
  resolutionCharacter: string;
  resolutionImage: string;
}

/** `TurnView` of 5.3: `result` is the triggered action's result text, or null. */
export interface TurnView {
  number: number;
  phase: Phase;
  playerText: string;
  narration: string;
  aiGenerated: true;
  result: string | null;
}

/** `ItemView` of 5.3 and API-063: only for an owned item (section 2.3). */
export interface ItemView {
  code: string;
  name: string;
  evidence: boolean;
  description: string | null;
  image: string | null;
}

/** `EndingView` of 5.3: only for the ending the game reached. */
export interface EndingView {
  code: string;
  outcome: Outcome;
  text: string;
}

/** `GameView` of 5.3 (ENG-081). */
export interface GameView {
  id: string;
  case: CaseView;
  phase: Phase;
  actionsLeft: number;
  resolutionTurnsLeft: number;
  playerTextMax: number;
  blocked: boolean;
  evidenceFile: ItemView[];
  history: TurnView[];
  ending: EndingView | null;
  startedAt: string;
  finishedAt: string | null;
}

export function toCaseView(row: {
  id: string;
  title: string;
  side: Side;
  actionLimit: number;
  intro: string;
  sceneImage: string;
  resolutionCharacter: string;
  resolutionImage: string;
}): CaseView {
  return {
    id: row.id,
    title: row.title,
    side: row.side,
    actionLimit: row.actionLimit,
    intro: row.intro,
    sceneImage: row.sceneImage,
    resolutionCharacter: row.resolutionCharacter,
    resolutionImage: row.resolutionImage,
  };
}

export function toTurnView(row: {
  number: number;
  phase: Phase;
  playerText: string;
  narration: string;
  action: { result: string } | null;
}): TurnView {
  return {
    number: row.number,
    phase: row.phase,
    playerText: row.playerText,
    narration: row.narration,
    // ENG-091: every narration carries its "AI-generated" label.
    aiGenerated: true,
    result: row.action?.result ?? null,
  };
}

export function toItemView(row: {
  code: string;
  name: string;
  evidence: boolean;
  description: string | null;
  image: string | null;
}): ItemView {
  // ENG-090: never `meaning`.
  return {
    code: row.code,
    name: row.name,
    evidence: row.evidence,
    description: row.description,
    image: row.image,
  };
}

export function toEndingView(row: {
  code: string;
  outcome: Outcome;
  text: string;
}): EndingView {
  return { code: row.code, outcome: row.outcome, text: row.text };
}

/** What toGameView reads of a stored game, with its relations. */
export interface StoredGameForView {
  id: string;
  phase: Phase;
  actionsLeft: number;
  resolutionTurnsLeft: number;
  unusableAnswers: number;
  startedAt: Date;
  finishedAt: Date | null;
  case: Parameters<typeof toCaseView>[0];
  items: { gainedAt: Date; item: Parameters<typeof toItemView>[0] }[];
  turns: Parameters<typeof toTurnView>[0][];
  ending: Parameters<typeof toEndingView>[0] | null;
}

/**
 * ENG-081: the GameView of a stored game. `blocked` is ENG-043; the count of
 * unusable answers itself is not sent. `playerTextMax` is PLAYER_TEXT_MAX
 * (API-057). Dates are ISO 8601 strings in UTC (API-006).
 */
export function toGameView(
  game: StoredGameForView,
  constants: Pick<
    Constants,
    'PLAYER_TEXT_MAX' | 'MAX_UNUSABLE_ANSWERS_PER_GAME'
  >,
): GameView {
  // ENG-090: ordered by the moment the item was gained, then by id.
  const items = [...game.items].sort(
    (a, b) =>
      a.gainedAt.getTime() - b.gainedAt.getTime() ||
      (a.item.code < b.item.code ? -1 : a.item.code > b.item.code ? 1 : 0),
  );
  // ENG-091: every stored turn, in order.
  const turns = [...game.turns].sort((a, b) => a.number - b.number);
  return {
    id: game.id,
    case: toCaseView(game.case),
    phase: game.phase,
    actionsLeft: game.actionsLeft,
    resolutionTurnsLeft: game.resolutionTurnsLeft,
    playerTextMax: constants.PLAYER_TEXT_MAX,
    blocked: game.unusableAnswers >= constants.MAX_UNUSABLE_ANSWERS_PER_GAME,
    evidenceFile: items.map((row) => toItemView(row.item)),
    history: turns.map(toTurnView),
    // Section 2.3: an ending is visible only once reached.
    ending: game.ending === null ? null : toEndingView(game.ending),
    startedAt: game.startedAt.toISOString(),
    finishedAt: game.finishedAt?.toISOString() ?? null,
  };
}

/** `GameSummary` of 5.3: `outcome` is the reached ending's outcome, or null. */
export interface GameSummary {
  id: string;
  caseId: string;
  caseTitle: string;
  phase: Phase;
  outcome: Outcome | null;
  startedAt: string;
  finishedAt: string | null;
}

/** What toGameSummary reads of a stored game. */
export interface StoredGameForSummary {
  id: string;
  phase: Phase;
  startedAt: Date;
  finishedAt: Date | null;
  case: { id: string; title: string };
  ending: { outcome: Outcome } | null;
}

/** API-004, ENG-061: one entry of `GET /api/games`. Dates in UTC (API-006). */
export function toGameSummary(game: StoredGameForSummary): GameSummary {
  return {
    id: game.id,
    caseId: game.case.id,
    caseTitle: game.case.title,
    phase: game.phase,
    // Section 2.3: an ending's outcome is visible only once reached.
    outcome: game.ending?.outcome ?? null,
    startedAt: game.startedAt.toISOString(),
    finishedAt: game.finishedAt?.toISOString() ?? null,
  };
}

/** `TurnResult` of 5.3 (ENG-060, ENG-077). */
export interface TurnResult {
  turn: TurnView;
  itemsGained: ItemView[];
  game: { phase: Phase; actionsLeft: number; resolutionTurnsLeft: number };
  ending: EndingView | null;
}

/**
 * ENG-060: the result of a committed turn. `itemsGained` holds only the items new
 * this turn (ENG-050), in id order: they were all gained at the same moment
 * (ENG-090). `ending` is set only when this turn finished the game (5.3).
 */
export function toTurnResult(turn: {
  turn: Parameters<typeof toTurnView>[0];
  itemsGained: Parameters<typeof toItemView>[0][];
  game: { phase: Phase; actionsLeft: number; resolutionTurnsLeft: number };
  ending: Parameters<typeof toEndingView>[0] | null;
}): TurnResult {
  const itemsGained = [...turn.itemsGained].sort((a, b) =>
    a.code < b.code ? -1 : a.code > b.code ? 1 : 0,
  );
  return {
    turn: toTurnView(turn.turn),
    itemsGained: itemsGained.map(toItemView),
    game: {
      phase: turn.game.phase,
      actionsLeft: turn.game.actionsLeft,
      resolutionTurnsLeft: turn.game.resolutionTurnsLeft,
    },
    ending: turn.ending === null ? null : toEndingView(turn.ending),
  };
}
