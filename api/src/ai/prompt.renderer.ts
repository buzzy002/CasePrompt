import type { Constants } from '../config/config.js';
import {
  availableActions,
  doneActions,
  isFinalTurn,
  reachableEndings,
} from '../engine/game-state.js';
import type {
  ActionData,
  CaseData,
  GameState,
  ItemData,
} from '../engine/types.js';
import { wrapPlayer } from './player-text.js';
import { fillTemplate, type Templates } from './prompt.templates.js';

/** A stored Turn, as the prompts need it. */
export interface HistoryTurn {
  /** As the player typed it: it is cleaned here (AI-014). */
  readonly playerText: string;
  readonly narration: string;
}

/** The constants of section 0.1 written in the prompts: pass `config.constants`. */
export type PromptLimits = Pick<
  Constants,
  | 'HISTORY_WINDOW'
  | 'NARRATION_MAX'
  | 'CONDITION_MAX_LENGTH'
  | 'CONDITION_MAX_COUNT'
>;

/**
 * Builds the two messages of a model call (3.2). The result is full of secrets: never log
 * it nor send it to the player (AI-051, ENG-061).
 */
export class PromptRenderer {
  constructor(
    private readonly templates: Templates,
    private readonly limits: PromptLimits,
  ) {}

  /**
   * The system message of an investigation turn: what AI-020 lists and nothing of AI-021.
   * `history` holds the turns of the investigation, oldest first.
   */
  renderInvestigation(
    caseData: CaseData,
    state: GameState,
    history: readonly HistoryTurn[],
  ): string {
    return fillTemplate<'investigation'>(this.templates.investigation, {
      title: caseData.title,
      side: caseData.side,
      intro: caseData.intro,
      truth: caseData.truth,
      ai_guidance: caseData.aiGuidance,
      scene_description: caseData.sceneDescription,
      scene_details: list(caseData.sceneDetails),
      conditions: list(state.conditions),
      items_owned: list(ownedItems(caseData, state).map(itemLine)),
      available_actions: list(
        byId(availableActions(caseData, state)).map((action) =>
          availableActionLine(action, caseData, state),
        ),
      ),
      done_actions: list(
        byId(doneActions(caseData, state)).map(
          (action) => `${action.description} → ${action.result}`,
        ),
      ),
      history: this.history(history),
      narration_max: String(this.limits.NARRATION_MAX),
      condition_max_length: String(this.limits.CONDITION_MAX_LENGTH),
      condition_max_count: String(this.limits.CONDITION_MAX_COUNT),
    });
  }

  /**
   * The system message of a resolution turn: what AI-030 lists and nothing of AI-031.
   * `history` holds the turns of the resolution only, oldest first.
   */
  renderResolution(
    caseData: CaseData,
    state: GameState,
    history: readonly HistoryTurn[],
  ): string {
    const owned = ownedItems(caseData, state);
    return fillTemplate<'resolution'>(this.templates.resolution, {
      title: caseData.title,
      side: caseData.side,
      intro: caseData.intro,
      truth: caseData.truth,
      ai_guidance: caseData.aiGuidance,
      character: caseData.resolutionCharacter,
      tone: caseData.resolutionTone,
      items_owned: list(owned.map(itemLine)),
      evidence_found: String(evidenceCount(owned)),
      evidence_total: String(evidenceCount([...caseData.items.values()])),
      reachable_endings: list(
        byId(reachableEndings(caseData, state)).map(
          (ending) => `${ending.code} (${ending.outcome}): ${ending.aiHint}`,
        ),
      ),
      is_final_turn: isFinalTurn(state) ? 'yes' : 'no',
      history: this.history(history),
      narration_max: String(this.limits.NARRATION_MAX),
    });
  }

  /** The user message of either phase: the player's text of this turn (AI-012). */
  buildUserMessage(text: string): string {
    return wrapPlayer(text);
  }

  private history(turns: readonly HistoryTurn[]): string {
    return (
      turns
        .slice(-this.limits.HISTORY_WINDOW)
        .map(
          (turn) =>
            `Player: ${wrapPlayer(turn.playerText)}\nGame master: ${turn.narration}`,
        )
        .join('\n') || EMPTY
    );
  }
}

/** AI-011: an empty list is never left blank. */
const EMPTY = '(none)';

function list(entries: readonly string[]): string {
  return entries.map((entry) => `- ${entry}`).join('\n') || EMPTY;
}

/** AI-015: ids are ASCII (CASE-011), so `<` compares them in code-point order. */
function byId<T extends { readonly code: string }>(entries: readonly T[]): T[] {
  return entries.toSorted((a, b) =>
    a.code < b.code ? -1 : a.code > b.code ? 1 : 0,
  );
}

function ownedItems(caseData: CaseData, state: GameState): ItemData[] {
  return byId(
    [...caseData.items.values()].filter((item) => state.items.has(item.code)),
  );
}

function evidenceCount(items: readonly ItemData[]): number {
  return items.filter((item) => item.evidence).length;
}

/** AI-015, AI-018: one line, with the secret meaning first, then what the player sees. */
function itemLine(item: ItemData): string {
  const line =
    item.meaning === null ? item.name : `${item.name}: ${item.meaning}`;
  return item.description === null
    ? line
    : `${line} | the player sees: ${item.description.replace(/\s*[\r\n]+\s*/g, ' ')}`;
}

/** AI-020: a `helped_by` item that the player does not own is left out. */
function availableActionLine(
  action: ActionData,
  caseData: CaseData,
  state: GameState,
): string {
  const helpers = ownedItems(caseData, state)
    .filter((item) => action.helpedBy.includes(item.code))
    .map((item) => item.name)
    .join(', ');
  return (
    `${action.code}: ${action.description}` +
    ` | hint: ${action.aiHint ?? EMPTY}` +
    ` | helped by: ${helpers || EMPTY}`
  );
}
