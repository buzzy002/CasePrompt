import { caseDataFromFile, testCaseFile } from '../../test/factories/index.js';
import { doneInOrder } from './game-state.repository.js';

const caseData = caseDataFromFile(testCaseFile());
const at = (iso: string) => new Date(iso);

describe('doneInOrder', () => {
  it('ENG-003: done actions come in the order of doneAt', () => {
    expect(
      doneInOrder(
        [
          { code: 'open_chest', doneAt: at('2026-12-01T10:03:00Z') },
          { code: 'search_drawer', doneAt: at('2026-12-01T10:01:00Z') },
          { code: 'open_door', doneAt: at('2026-12-01T10:02:00Z') },
        ],
        caseData,
      ),
    ).toEqual(['search_drawer', 'open_door', 'open_chest']);
  });

  it('ENG-003: actions done at the same instant come in an order that meets their requires', () => {
    const same = at('2026-12-01T10:00:00Z');
    expect(
      doneInOrder(
        [
          { code: 'read_letter', doneAt: same },
          { code: 'open_chest', doneAt: same },
          { code: 'open_door', doneAt: same },
        ],
        caseData,
      ),
    ).toEqual(['open_door', 'open_chest', 'read_letter']);
  });

  it('ENG-003: an action that could never be applied comes last, for the engine to report', () => {
    const same = at('2026-12-01T10:00:00Z');
    expect(
      doneInOrder(
        [
          { code: 'open_chest', doneAt: same },
          { code: 'search_drawer', doneAt: same },
        ],
        caseData,
      ),
    ).toEqual(['search_drawer', 'open_chest']);
  });
});
