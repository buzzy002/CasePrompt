import { AppException } from '../common/errors.js';
import { GameIdPipe } from './game-id.pipe.js';

describe('GameIdPipe', () => {
  const pipe = new GameIdPipe();

  it('API-005: accepts a UUID, in lower case', () => {
    expect(pipe.transform('0E9C1C2A-6D3B-4F0E-9A1B-2C3D4E5F6A7B')).toBe(
      '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7b',
    );
  });

  it.each(['abc', '123', '../x', '0e9c1c2a-6d3b-4f0e-9a1b-2c3d4e5f6a7', ''])(
    'API-005: a malformed game id %j gives 404 NOT_FOUND, never 400',
    (id) => {
      let error: unknown;
      try {
        pipe.transform(id);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe('NOT_FOUND');
      expect((error as AppException).getStatus()).toBe(404);
    },
  );
});
