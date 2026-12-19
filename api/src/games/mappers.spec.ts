import { defaultConstants } from '../../test/factories/db.js';
import { type StoredGameForView, toGameView } from './mappers.js';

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
        { code: 'letter', name: 'Letter', evidence: true },
        { code: 'key', name: 'Brass key', evidence: false },
        { code: 'knife', name: 'Knife', evidence: true },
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
