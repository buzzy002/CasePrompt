import { defaultConstants } from '../../test/factories/db.js';
import {
  type StoredGameForSummary,
  type StoredGameForView,
  toCaseView,
  toGameSummary,
  toGameView,
  toTurnResult,
} from './mappers.js';

const constants = defaultConstants();

/** A stored game with every secret the database holds, to check ENG-061. */
function storedGame(overrides: Partial<StoredGameForView> = {}) {
  const secretCase = {
    id: 'test-office',
    title: 'Death in the test office',
    side: 'DEFENCE' as const,
    actionLimit: 20,
    intro: 'The CEO was found dead.',
    sceneImage: 'test-office.png',
    resolutionCharacter: 'Judge Moreau',
    resolutionImage: 'test-court.png',
    truth: 'SECRET-truth',
    aiGuidance: 'SECRET-guidance',
    sceneDescription: 'SECRET-scene',
    sceneDetails: ['SECRET-detail'],
    resolutionTone: 'SECRET-tone',
  };
  return {
    id: '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
    userId: 'SECRET-user',
    caseId: 'test-office',
    phase: 'INVESTIGATION' as const,
    actionsLeft: 18,
    resolutionTurnsLeft: 5,
    unusableAnswers: 3,
    turnStartedAt: null,
    startedAt: new Date('2026-12-01T18:00:00Z'),
    finishedAt: null,
    case: secretCase,
    items: [
      {
        gainedAt: new Date('2026-12-01T18:05:00Z'),
        item: {
          id: 'SECRET-uuid-knife',
          code: 'knife',
          name: 'Knife',
          evidence: true,
          meaning: 'SECRET-meaning',
          description: 'A clean blade.',
          image: 'blade-1a2b.jpg',
        },
      },
      {
        gainedAt: new Date('2026-12-01T18:05:00Z'),
        item: {
          id: 'SECRET-uuid-key',
          code: 'key',
          name: 'Brass key',
          evidence: false,
          meaning: null,
          description: null,
          image: null,
        },
      },
      {
        gainedAt: new Date('2026-12-01T18:01:00Z'),
        item: {
          id: 'SECRET-uuid-letter',
          code: 'letter',
          name: 'Letter',
          evidence: true,
          meaning: 'SECRET-meaning-2',
          description: 'A crumpled letter.',
          image: null,
        },
      },
    ],
    turns: [
      {
        number: 2,
        phase: 'INVESTIGATION' as const,
        playerText: 'I read it.',
        narration: 'Nothing new.',
        action: null,
      },
      {
        number: 1,
        phase: 'INVESTIGATION' as const,
        playerText: 'I open the drawer.',
        narration: 'It slides open.',
        action: {
          id: 'SECRET-uuid-action',
          code: 'SECRET-search_drawer',
          description: 'SECRET-description',
          aiHint: 'SECRET-hint',
          result: 'A key and a knife.',
        },
      },
    ],
    ending: null,
    ...overrides,
  } as StoredGameForView;
}

describe('toGameView', () => {
  it('ENG-081, API-004: the exact GameView of 5.3', () => {
    expect(toGameView(storedGame(), constants)).toEqual({
      id: '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
      case: {
        id: 'test-office',
        title: 'Death in the test office',
        side: 'DEFENCE',
        actionLimit: 20,
        intro: 'The CEO was found dead.',
        sceneImage: 'test-office.png',
        resolutionCharacter: 'Judge Moreau',
        resolutionImage: 'test-court.png',
      },
      phase: 'INVESTIGATION',
      actionsLeft: 18,
      resolutionTurnsLeft: 5,
      playerTextMax: constants.PLAYER_TEXT_MAX,
      blocked: false,
      evidenceFile: [
        {
          code: 'letter',
          name: 'Letter',
          evidence: true,
          description: 'A crumpled letter.',
          image: null,
        },
        {
          code: 'key',
          name: 'Brass key',
          evidence: false,
          description: null,
          image: null,
        },
        {
          code: 'knife',
          name: 'Knife',
          evidence: true,
          description: 'A clean blade.',
          image: 'blade-1a2b.jpg',
        },
      ],
      history: [
        {
          number: 1,
          phase: 'INVESTIGATION',
          playerText: 'I open the drawer.',
          narration: 'It slides open.',
          aiGenerated: true,
          result: 'A key and a knife.',
        },
        {
          number: 2,
          phase: 'INVESTIGATION',
          playerText: 'I read it.',
          narration: 'Nothing new.',
          aiGenerated: true,
          result: null,
        },
      ],
      ending: null,
      startedAt: '2026-12-01T18:00:00.000Z',
      finishedAt: null,
    });
  });

  it('ENG-061: no secret field of the stored game reaches the view', () => {
    const json = JSON.stringify(toGameView(storedGame(), constants));
    expect(json).not.toContain('SECRET');
    expect(json).not.toContain('unusableAnswers');
    expect(json).not.toContain('turnStartedAt');
  });

  it('ENG-090: items ordered by the moment they were gained, then by id', () => {
    const codes = toGameView(storedGame(), constants).evidenceFile.map(
      (i) => i.code,
    );
    expect(codes).toEqual(['letter', 'key', 'knife']);
  });

  it('ENG-043, API-057: blocked from MAX_UNUSABLE_ANSWERS_PER_GAME, limit from PLAYER_TEXT_MAX', () => {
    const limits = {
      ...constants,
      MAX_UNUSABLE_ANSWERS_PER_GAME: 3,
      PLAYER_TEXT_MAX: 123,
    };
    const view = toGameView(storedGame({ unusableAnswers: 3 }), limits);
    expect(view.blocked).toBe(true);
    expect(view.playerTextMax).toBe(123);
    expect(toGameView(storedGame({ unusableAnswers: 2 }), limits).blocked).toBe(
      false,
    );
  });

  it('API-006, section 2.3: the reached ending and the finish date, in UTC', () => {
    const view = toGameView(
      storedGame({
        phase: 'FINISHED',
        finishedAt: new Date('2026-12-02T09:30:00+02:00'),
        ending: {
          id: 'SECRET-uuid-ending',
          code: 'acquitted',
          outcome: 'WIN',
          text: 'Free.',
          aiHint: 'SECRET-ending-hint',
        } as never,
      }),
      constants,
    );
    expect(view.ending).toEqual({
      code: 'acquitted',
      outcome: 'WIN',
      text: 'Free.',
    });
    expect(view.finishedAt).toBe('2026-12-02T07:30:00.000Z');
    expect(JSON.stringify(view)).not.toContain('SECRET');
  });
});

describe('toCaseView', () => {
  it('ENG-061, ENG-063: only the visible fields of a case, never its secrets', () => {
    const row = storedGame().case as Parameters<typeof toCaseView>[0];
    const view = toCaseView(row);
    expect(Object.keys(view).sort()).toEqual(
      [
        'actionLimit',
        'id',
        'intro',
        'resolutionCharacter',
        'resolutionImage',
        'sceneImage',
        'side',
        'title',
      ].sort(),
    );
    expect(JSON.stringify(view)).not.toContain('SECRET');
  });
});

describe('toGameSummary', () => {
  /** A stored game with secrets around the fields a summary reads. */
  function stored(overrides: Partial<StoredGameForSummary> = {}) {
    return {
      id: '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
      userId: 'SECRET-user',
      phase: 'INVESTIGATION' as const,
      unusableAnswers: 4,
      startedAt: new Date('2026-12-01T19:00:00+01:00'),
      finishedAt: null,
      case: { id: 'test-office', title: 'Death', truth: 'SECRET-truth' },
      ending: null,
      ...overrides,
    } as StoredGameForSummary;
  }

  it('API-004: the exact GameSummary of 5.3, dates in UTC (API-006)', () => {
    expect(toGameSummary(stored())).toEqual({
      id: '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
      caseId: 'test-office',
      caseTitle: 'Death',
      phase: 'INVESTIGATION',
      outcome: null,
      startedAt: '2026-12-01T18:00:00.000Z',
      finishedAt: null,
    });
  });

  it("section 5.3: outcome is the reached ending's outcome, nothing else of the ending", () => {
    const summary = toGameSummary(
      stored({
        phase: 'FINISHED',
        finishedAt: new Date('2026-12-02T10:00:00Z'),
        ending: {
          outcome: 'LOSS',
          id: 'SECRET-uuid',
          aiHint: 'SECRET-hint',
          text: 'SECRET-text',
        } as never,
      }),
    );
    expect(summary.outcome).toBe('LOSS');
    expect(summary.finishedAt).toBe('2026-12-02T10:00:00.000Z');
    expect(JSON.stringify(summary)).not.toContain('SECRET');
  });

  it('ENG-061: no secret field of the stored game reaches the summary', () => {
    const json = JSON.stringify(toGameSummary(stored()));
    expect(json).not.toContain('SECRET');
    expect(json).not.toContain('unusableAnswers');
  });
});

describe('toTurnResult', () => {
  const turn = {
    number: 4,
    phase: 'INVESTIGATION' as const,
    playerText: 'I open the drawer.',
    narration: 'You open the drawer.',
    action: {
      result: 'In the drawer: a key.',
      description: 'SECRET-description',
    },
  };
  const items = [
    {
      code: 'knife',
      name: 'Knife',
      evidence: true,
      meaning: 'SECRET-meaning',
      description: 'A clean blade.',
      image: 'blade-1a2b.jpg',
    },
    {
      code: 'key',
      name: 'Brass key',
      evidence: false,
      meaning: null,
      description: null,
      image: null,
    },
  ];
  const game = {
    phase: 'INVESTIGATION' as const,
    actionsLeft: 15,
    resolutionTurnsLeft: 5,
  };

  it('ENG-060, API-063, 5.3: the exact TurnResult, items by id, result apart from the narration', () => {
    expect(
      toTurnResult({
        turn,
        itemsGained: items,
        game: { ...game, unusableAnswers: 3 } as typeof game,
        ending: null,
      }),
    ).toEqual({
      turn: {
        number: 4,
        phase: 'INVESTIGATION',
        playerText: 'I open the drawer.',
        narration: 'You open the drawer.',
        aiGenerated: true,
        result: 'In the drawer: a key.',
      },
      itemsGained: [
        {
          code: 'key',
          name: 'Brass key',
          evidence: false,
          description: null,
          image: null,
        },
        {
          code: 'knife',
          name: 'Knife',
          evidence: true,
          description: 'A clean blade.',
          image: 'blade-1a2b.jpg',
        },
      ],
      game: { phase: 'INVESTIGATION', actionsLeft: 15, resolutionTurnsLeft: 5 },
      ending: null,
    });
  });

  it('ENG-061: no secret field reaches the result', () => {
    const json = JSON.stringify(
      toTurnResult({ turn, itemsGained: items, game, ending: null }),
    );
    expect(json).not.toContain('SECRET');
    expect(json).not.toContain('unusableAnswers');
  });

  it('ENG-060: a turn without action has result null', () => {
    const result = toTurnResult({
      turn: { ...turn, action: null },
      itemsGained: [],
      game,
      ending: null,
    });
    expect(result.turn.result).toBeNull();
    expect(result.itemsGained).toEqual([]);
  });
});
