// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TurnView } from '../../api/types.js';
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

  it('DESIGN.md 7: names each voice above its text', () => {
    const [first, second] = wrapper
      .findAll('li')
      .map((turn) => turn.findAll('p').map((line) => line.text()));
    expect(first).toEqual([
      'You',
      'look around',
      'Game master · AI-generated',
      '<b>x</b>',
    ]);
    expect(second!.slice(4)).toEqual([
      'What you found',
      'In the drawer: <i>a key</i>.',
    ]);
  });

  it('says so when nothing has been played', () => {
    const empty = mount(TurnHistory, { props: { history: [] } });
    expect(empty.text()).toBe('Nothing has happened yet.');
    expect(empty.find('ol').exists()).toBe(false);
  });
});

describe('TurnHistory scrolling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function turn(number: number): TurnView {
    return {
      number,
      phase: 'INVESTIGATION',
      playerText: `text ${number}`,
      narration: `narration ${number}`,
      aiGenerated: true,
      result: null,
    };
  }

  it('DESIGN.md 7: opens on the last turn, and follows a new one', async () => {
    // jsdom has no layout: 100 px a turn stands for the real height.
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(
      function (this: Element) {
        return this.children.length * 100;
      },
    );
    const wrapper = mount(TurnHistory, {
      props: { history: [turn(1), turn(2)] },
    });
    const list = wrapper.get('ol').element;
    expect(list.scrollTop).toBe(200);

    await wrapper.setProps({ history: [turn(1), turn(2), turn(3)] });
    await nextTick();
    expect(list.scrollTop).toBe(300);
  });
});
