import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/index.js';
import { MOCK_CASE } from '../../api/mock/data.js';
import type { TurnResult } from '../../api/types.js';
import TurnInput from './TurnInput.vue';

// The real mock API, without its delay.
vi.mock('../../api/index.js', async () => {
  const { createMockApi } = await import('../../api/mock/endpoints.mock.js');
  return { api: createMockApi({ latencyMs: 0 }) };
});

async function mountInput(mode: 'investigation' | 'resolution') {
  const game = await api.startGame(MOCK_CASE.id);
  if (mode === 'resolution') await api.goToTrial(game.id);
  const wrapper = mount(TurnInput, {
    props: { gameId: game.id, maxLength: game.playerTextMax, mode },
  });
  return {
    wrapper,
    max: game.playerTextMax,
    field: wrapper.get('textarea'),
    button: wrapper.get('button'),
    counter: wrapper.get('[data-test="length"]'),
  };
}

// jsdom has no matchMedia: says whether the main pointer is a finger.
function setTouch(touch: boolean): void {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }));
}

beforeEach(() => {
  setActivePinia(createPinia());
  setTouch(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('TurnInput', () => {
  it('API-050, API-051: a failed turn keeps the text and shows the fixed message of its code', async () => {
    const { wrapper, field, button } = await mountInput('investigation');
    await field.setValue(' fail ');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(field.element.value).toBe(' fail ');
    // The mock's own "message" is "The game master is unavailable.", without the end.
    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe(
      'The game master is unavailable. Your game is saved.',
    );
    expect(
      alert.element.compareDocumentPosition(field.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(wrapper.emitted('error')).toEqual([['AI_UNAVAILABLE']]);
    expect(wrapper.emitted('result')).toBeUndefined();
    expect(button.element.disabled).toBe(false);
  });

  it('ENG-060: a successful turn emits its result, clears the field and the previous error', async () => {
    const { wrapper, field } = await mountInput('investigation');
    await field.setValue('fail');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await field.setValue('Search the drawer');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    const [result] = wrapper.emitted('result')![0] as [TurnResult];
    expect(result.turn.playerText).toBe('Search the drawer');
    expect(result.itemsGained).toHaveLength(1);
    expect(field.element.value).toBe('');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('API-057: the counter counts code points after trimming, so an emoji is 1', async () => {
    const { field, counter, max } = await mountInput('investigation');
    await field.setValue('  🔍  ');
    expect(counter.text()).toBe(`1 / ${max}`);
  });

  it('API-057, ENG-021: Send is disabled at 0 and above maxLength, enabled at maxLength', async () => {
    const { wrapper, field, button, max } = await mountInput('investigation');
    const turn = vi.spyOn(api, 'investigationTurn');
    expect(button.element.disabled).toBe(true);
    await field.setValue('   ');
    expect(button.element.disabled).toBe(true);
    await field.setValue('🔍'.repeat(max));
    expect(button.element.disabled).toBe(false);
    await field.setValue('🔍'.repeat(max + 1));
    expect(button.element.disabled).toBe(true);

    await wrapper.get('form').trigger('submit');
    expect(turn).not.toHaveBeenCalled();
  });

  it('API-057: the limit is the prop, not a fixed number', async () => {
    const { wrapper, field, button, counter } =
      await mountInput('investigation');
    await wrapper.setProps({ maxLength: 3 });
    await field.setValue('four');
    expect(counter.text()).toBe('4 / 3');
    expect(button.element.disabled).toBe(true);
  });

  it('ENG-023: Send is disabled while a turn is pending, and a second submit sends nothing', async () => {
    const { wrapper, field, button } = await mountInput('investigation');
    let refuse!: (error: Error) => void;
    const turn = vi
      .spyOn(api, 'investigationTurn')
      .mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    await field.setValue('Look around');
    await wrapper.get('form').trigger('submit');
    expect(button.element.disabled).toBe(true);
    expect(field.element.readOnly).toBe(true);
    await wrapper.get('form').trigger('submit');
    expect(turn).toHaveBeenCalledOnce();

    refuse(new Error('network'));
    await flushPromises();
    expect(field.element.readOnly).toBe(false);
    expect(button.element.disabled).toBe(false);
  });

  it.each([
    ['Enter', false, {}],
    ['Ctrl+Enter', false, { ctrlKey: true }],
    ['Cmd+Enter', false, { metaKey: true }],
    ['Ctrl+Enter on a touch screen', true, { ctrlKey: true }],
  ])('%s sends the turn', async (_name, touch, modifiers) => {
    setTouch(touch);
    const { field } = await mountInput('investigation');
    const turn = vi.spyOn(api, 'investigationTurn');
    await field.setValue('Look around');
    await field.trigger('keydown', { key: 'Enter', ...modifiers });
    await flushPromises();
    expect(turn).toHaveBeenCalledOnce();
    expect(field.element.value).toBe('');
  });

  it.each([
    ['Shift+Enter (new line)', false, { shiftKey: true }],
    ['Enter while composing a character', false, { isComposing: true }],
    ['Enter on a touch screen (new line)', true, {}],
  ])('%s does not send the turn', async (_name, touch, init) => {
    setTouch(touch);
    const { field } = await mountInput('investigation');
    const turn = vi.spyOn(api, 'investigationTurn');
    await field.setValue('Look around');
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      cancelable: true,
      ...init,
    });
    field.element.dispatchEvent(event);
    await flushPromises();
    // Not prevented: the browser inserts the new line itself.
    expect(event.defaultPrevented).toBe(false);
    expect(turn).not.toHaveBeenCalled();
    expect(field.element.value).toBe('Look around');
  });

  it('ENG-014: the resolution mode plays a resolution turn', async () => {
    const { wrapper, field } = await mountInput('resolution');
    await field.setValue('My client is innocent.');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    const [result] = wrapper.emitted('result')![0] as [TurnResult];
    expect(result.turn.phase).toBe('RESOLUTION');
  });
});
