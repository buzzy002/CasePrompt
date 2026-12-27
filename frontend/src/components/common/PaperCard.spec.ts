import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PaperCard from './PaperCard.vue';

describe('PaperCard', () => {
  it('DESIGN.md 2: sets its own dark text, since the page around it writes in cream', () => {
    expect(mount(PaperCard).classes()).toContain('text-noir');
  });
});
