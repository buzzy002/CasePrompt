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
});
