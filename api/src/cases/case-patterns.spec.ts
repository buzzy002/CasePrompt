import { CaseIdPipe } from './case-id.pipe.js';
import { isCaseId, isImageName } from './case-patterns.js';

describe('case patterns of section 2.3', () => {
  it('API-005: a case id follows ^[a-z0-9]+(-[a-z0-9]+)*$, 1 to 50 characters', () => {
    for (const id of [
      'test-office',
      'ceo-office',
      'a',
      'case-1',
      'x'.repeat(50),
    ]) {
      expect(isCaseId(id)).toBe(true);
    }
    for (const id of [
      '',
      'Test',
      'a--b',
      '-a',
      'a-',
      'a_b',
      'a b',
      '../a',
      'x'.repeat(51),
    ]) {
      expect(isCaseId(id)).toBe(false);
    }
  });

  it('API-041: an image name follows ^[a-z0-9-]+\\.(png|jpg|webp)$', () => {
    for (const name of ['test-office.png', 'court.jpg', 'a-1.webp']) {
      expect(isImageName(name)).toBe(true);
    }
    for (const name of [
      '../x.png',
      '..\\x.png',
      '/etc/passwd',
      'x.png/..',
      '.png',
      'X.png',
      'x.jpeg',
      'x.png.gif',
      'x.PNG',
      'a b.png',
      'x.png\n',
    ]) {
      expect(isImageName(name)).toBe(false);
    }
  });
});

describe('CaseIdPipe', () => {
  const pipe = new CaseIdPipe();

  it('API-005: passes a well-formed case id through', () => {
    expect(pipe.transform('test-office')).toBe('test-office');
  });

  it('API-005: a malformed case id gives 404 NOT_FOUND, never 400', () => {
    for (const id of ['Not_A_Case', 'a--b', 'x'.repeat(51)]) {
      expect(() => pipe.transform(id)).toThrow(
        expect.objectContaining({ code: 'NOT_FOUND' }) as Error,
      );
    }
  });
});
