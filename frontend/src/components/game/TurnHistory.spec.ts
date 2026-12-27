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
        {
          number: 2,
          phase: 'INVESTIGATION',
          playerText: 'open the drawer',
          narration: 'The drawer slides open.',
          aiGenerated: true,
          result: 'In the drawer: <i>a key</i>.',
        },
      ],
    },
  });

  it('API-052: shows markup in a narration as plain text', () => {
    expect(wrapper.text()).toContain('<b>x</b>');
    expect(wrapper.find('b').exists()).toBe(false);
  });

  it('ENG-091: shows the turns in order, with the result in a block of its own', () => {
    const [first, second] = wrapper.findAll('li');
    expect(first!.text()).toContain('look around');
    expect(first!.find('[data-test="result"]').exists()).toBe(false);
    expect(second!.text()).toMatch(
      /open the drawer.*The drawer slides open\..*In the drawer/s,
    );
    expect(second!.get('[data-test="result"]').text()).toBe(
      'In the drawer: <i>a key</i>.',
    );
  });

  it('API-053: labels the narration as AI-generated', () => {
    const labels = wrapper
      .findAll('li')
      .map((turn) => turn.text().match(/AI-generated/g)?.length);
    expect(labels).toEqual([1, 1]);
  });
});
