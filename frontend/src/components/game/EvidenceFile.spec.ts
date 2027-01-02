import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import type { ItemView } from '../../api/types.js';
import EvidenceFile from './EvidenceFile.vue';
import SceneImage from './SceneImage.vue';

// Only imageUrl: any other call to the API would fail (API-063).
vi.mock('../../api/index.js', () => ({
  api: { imageUrl: (name: string) => `/api/images/${name}` },
}));

// jsdom has no scrollIntoView().
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

const nothing = { description: null, image: null };
const tie: ItemView = {
  code: 'tie',
  name: 'Red tie',
  evidence: true,
  ...nothing,
};
const key: ItemView = {
  code: 'key',
  name: 'Brass key',
  evidence: false,
  ...nothing,
};
const letter: ItemView = {
  code: 'letter',
  name: 'Letter',
  evidence: true,
  description: '"You have until Friday."\n<b>No signature.</b>',
  image: null,
};
const photo: ItemView = {
  code: 'photo',
  name: 'Class photo',
  evidence: false,
  description: null,
  image: 'photo-1a2b.jpg',
};

describe('EvidenceFile', () => {
  it('ENG-090: marks an evidence item with a symbol, and with a word for screen readers', () => {
    const wrapper = mount(EvidenceFile, { props: { items: [tie, key] } });
    const [evidence, plain] = wrapper.findAll('li');

    expect(evidence!.get('[aria-hidden="true"]').text()).toBe('■');
    expect(evidence!.get('.sr-only').text()).toBe('Evidence');
    expect(plain!.get('[aria-hidden="true"]').text()).toBe('');
    expect(plain!.find('.sr-only').exists()).toBe(false);
  });

  it('explains the symbol only when an item carries it', async () => {
    const wrapper = mount(EvidenceFile, { props: { items: [key] } });
    expect(wrapper.text()).not.toContain('■ evidence');
    await wrapper.setProps({ items: [key, tie] });
    expect(wrapper.text()).toContain('■ evidence');
  });

  it('says so when the file is empty', () => {
    const wrapper = mount(EvidenceFile, { props: { items: [] } });
    expect(wrapper.text()).toContain('Nothing in the file yet.');
    expect(wrapper.find('ul').exists()).toBe(false);
  });

  it('API-063: an item with a description or an image opens, one with neither does not', () => {
    const wrapper = mount(EvidenceFile, {
      props: { items: [letter, tie, photo] },
    });
    const [first, second, third] = wrapper.findAll('li');

    for (const line of [first!, third!]) {
      expect(line.get('button').attributes('aria-expanded')).toBe('false');
      expect(line.get('button svg').attributes('aria-hidden')).toBe('true');
    }
    expect(second!.find('button').exists()).toBe(false);
    expect(second!.find('svg').exists()).toBe(false);
    expect(wrapper.find('[data-test="details"]').exists()).toBe(false);
  });

  it('API-063: shows one item at a time, and a second click closes it', async () => {
    const wrapper = mount(EvidenceFile, { props: { items: [letter, photo] } });
    const [first, second] = wrapper.findAll('li > button');
    const details = () => wrapper.findAll('[data-test="details"]');

    await first!.trigger('click');
    expect(details()).toHaveLength(1);
    expect(first!.attributes('aria-expanded')).toBe('true');
    expect(first!.attributes('aria-controls')).toBe(
      details()[0]!.attributes('id'),
    );

    await second!.trigger('click');
    expect(details()).toHaveLength(1);
    expect(first!.attributes('aria-expanded')).toBe('false');
    expect(second!.attributes('aria-expanded')).toBe('true');
    const image = details()[0]!.getComponent(SceneImage);
    expect(image.props()).toEqual({
      src: '/api/images/photo-1a2b.jpg',
      alt: 'Class photo',
    });

    await second!.trigger('click');
    expect(details()).toHaveLength(0);
  });

  it('shows the items just gained, at the end of the list', async () => {
    const wrapper = mount(EvidenceFile, { props: { items: [tie, key] } });
    const list = wrapper.get('ul').element;
    Object.defineProperty(list, 'scrollHeight', { value: 400 });

    await wrapper.setProps({ items: [tie, key, photo], newCodes: ['photo'] });
    await nextTick();
    expect(list.scrollTop).toBe(400);
  });

  it('API-052: a description is text, never HTML, and keeps its line breaks', async () => {
    const wrapper = mount(EvidenceFile, { props: { items: [letter] } });
    await wrapper.get('button').trigger('click');

    const text = wrapper.get('[data-test="details"] p');
    expect(text.element.textContent).toBe(letter.description);
    expect(text.classes()).toContain('whitespace-pre-line');
    expect(text.find('b').exists()).toBe(false);
  });
});
