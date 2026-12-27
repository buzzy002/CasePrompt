// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TurnHistory from './TurnHistory.vue';

describe('TurnHistory', () => {
  const wrapper = mount(TurnHistory, {
    props: {
      history: [
        {
          number: 1,
          phase: 'INVESTIGATION',
          playerText: 'look around',
          narration: '<b>x</b>',
          aiGenerated: true,
          result: null,
        },
      ],
    },
  });

  it('API-052: shows markup in a narration as plain text', () => {
    expect(wrapper.text()).toContain('<b>x</b>');
    expect(wrapper.find('b').exists()).toBe(false);
  });

  it('API-053: labels the narration as AI-generated', () => {
    expect(wrapper.text()).toContain('AI-generated');
  });
});