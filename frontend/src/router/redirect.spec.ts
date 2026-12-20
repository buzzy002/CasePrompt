import { describe, expect, it } from 'vitest';
import { safeRedirect } from './redirect.js';

describe('safeRedirect', () => {
  it('keeps a path of this site, with its query', () => {
    expect(safeRedirect('/games/123')).toBe('/games/123');
    expect(safeRedirect('/admin?tab=calls')).toBe('/admin?tab=calls');
  });

  it('refuses another site and falls back to /cases', () => {
    for (const redirect of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'cases',
      '',
    ]) {
      expect(safeRedirect(redirect)).toBe('/cases');
    }
  });

  it('falls back when the query is missing or repeated', () => {
    expect(safeRedirect(undefined)).toBe('/cases');
    expect(safeRedirect(null)).toBe('/cases');
    expect(safeRedirect(['/games', '/admin'])).toBe('/cases');
  });
});
