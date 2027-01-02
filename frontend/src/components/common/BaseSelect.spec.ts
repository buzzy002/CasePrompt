import { afterEach, describe, expect, it } from 'vitest';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import BaseSelect from './BaseSelect.vue';

enableAutoUnmount(afterEach);

function mountSelect(props: { disabled?: boolean } = {}) {
  const wrapper = mount(BaseSelect<string>, {
    props: {
      modelValue: 'b',
      options: [
        { value: 'a', label: 'First' },
        { value: 'b', label: 'Second' },
        { value: 'c', label: 'Third' },
      ],
      label: 'Choice',
      ...props,
    },
    attachTo: document.body,
  });
  const button = wrapper.get('button');
  const isOpen = () => {
    const shown = wrapper.get('ul').isVisible();
    expect(button.attributes('aria-expanded')).toBe(String(shown));
    return shown;
  };
  // The option a screen reader announces.
  const highlighted = () =>
    wrapper
      .findAll('li')
      .find(
        (o) =>
          o.attributes('id') === button.attributes('aria-activedescendant'),
      )
      ?.text();
  const chosen = () => wrapper.emitted('update:modelValue');
  return { wrapper, button, isOpen, highlighted, chosen };
}

describe('BaseSelect', () => {
  it('shows the current option, and a click opens the list on it', async () => {
    const { wrapper, button, isOpen, highlighted } = mountSelect();
    expect(button.text()).toBe('Second');
    expect(isOpen()).toBe(false);

    await button.trigger('click');
    expect(isOpen()).toBe(true);
    expect(highlighted()).toBe('Second');
    expect(wrapper.get('[aria-selected="true"]').text()).toBe('Second');
  });

  // Safari does not focus a clicked button; neither does a click sent by a test.
  it('N5: a click gives the button the focus, so that losing it closes the list', async () => {
    const { button, isOpen } = mountSelect();
    await button.trigger('click');
    expect(document.activeElement).toBe(button.element);

    button.element.blur();
    await nextTick();
    expect(isOpen()).toBe(false);
  });

  it('a click on an option chooses it and closes the list', async () => {
    const { wrapper, button, isOpen, chosen } = mountSelect();
    await button.trigger('click');
    await wrapper.findAll('li')[2]!.trigger('click');

    expect(chosen()).toEqual([['c']]);
    expect(isOpen()).toBe(false);
  });

  it('the arrows move without choosing, and Enter (a click with no detail) chooses', async () => {
    const { button, highlighted, chosen } = mountSelect();
    await button.trigger('keydown', { key: 'ArrowDown' });
    await button.trigger('keydown', { key: 'ArrowUp' });
    await button.trigger('keydown', { key: 'ArrowUp' });
    expect(highlighted()).toBe('First');
    expect(chosen()).toBeUndefined();

    await button.trigger('click', { detail: 0 });
    expect(chosen()).toEqual([['a']]);
  });

  it('choosing the current option again changes nothing', async () => {
    const { wrapper, button, isOpen, chosen } = mountSelect();
    await button.trigger('click');
    await wrapper.findAll('li')[1]!.trigger('click');

    expect(isOpen()).toBe(false);
    expect(chosen()).toBeUndefined();
  });

  it.each([
    [
      'Escape',
      (b: HTMLElement) =>
        b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
    ],
    [
      'a second click',
      (b: HTMLElement) =>
        b.dispatchEvent(new MouseEvent('click', { detail: 1 })),
    ],
    [
      'losing the focus',
      (b: HTMLElement) => b.dispatchEvent(new FocusEvent('blur')),
    ],
    ['scrolling', () => window.dispatchEvent(new Event('scroll'))],
  ])('%s closes the list without choosing', async (_, act) => {
    const { wrapper, button, isOpen, chosen } = mountSelect();
    await button.trigger('click');
    act(button.element);
    await wrapper.vm.$nextTick();

    expect(isOpen()).toBe(false);
    expect(chosen()).toBeUndefined();
  });

  it('does not open while it is disabled', async () => {
    const { button, isOpen } = mountSelect({ disabled: true });
    await button.trigger('click');
    expect(isOpen()).toBe(false);
  });
});
