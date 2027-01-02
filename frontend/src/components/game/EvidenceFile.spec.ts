import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { ItemView } from '../../api/types.js';
import EvidenceFile from './EvidenceFile.vue';

const tie: ItemView = { code: 'tie', name: 'Red tie', evidence: true };
const key: ItemView = { code: 'key', name: 'Brass key', evidence: false };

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

  // jsdom applies no style: below md, this class folds the list.
  it('N5: on a phone the list is folded, and a button shows it and hides it', async () => {
    const wrapper = mount(EvidenceFile, { props: { items: [tie, key] } });
    const list = wrapper.get('ul');
    const button = wrapper.get('button[aria-controls]');
    expect(button.text()).toBe('Show (2)');
    expect(button.attributes('aria-expanded')).toBe('false');
    expect(button.attributes('aria-controls')).toBe(list.attributes('id'));
    expect(list.classes()).toContain('max-md:hidden');

    await button.trigger('click');
    expect(button.text()).toBe('Hide');
    expect(button.attributes('aria-expanded')).toBe('true');
    expect(list.classes()).not.toContain('max-md:hidden');

    await button.trigger('click');
    expect(list.classes()).toContain('max-md:hidden');
  });

  it('N5: the folded file says how many items are new, the open one labels them', async () => {
    const wrapper = mount(EvidenceFile, {
      props: { items: [tie, key], newCodes: ['key'] },
    });
    expect(wrapper.get('[data-test="new-count"]').text()).toBe('+1');

    await wrapper.get('button[aria-controls]').trigger('click');
    expect(wrapper.find('[data-test="new-count"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-test="new"]')).toHaveLength(1);
  });
});
