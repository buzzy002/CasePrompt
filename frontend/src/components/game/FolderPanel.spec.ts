import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FolderPanel from './FolderPanel.vue';

describe('FolderPanel', () => {
  it('DESIGN.md 5: carries its title on the tab, a short text next to it, and the sheet inside', () => {
    const wrapper = mount(FolderPanel, {
      props: { title: 'History' },
      slots: { default: '<p id="sheet">Turns</p>', aside: '10 actions left' },
    });

    expect(wrapper.get('h2').text()).toBe('History');
    // On the desk, not on the tab: the heading stays the title alone.
    expect(wrapper.get('h2').element.nextElementSibling?.textContent).toBe(
      '10 actions left',
    );
    expect(wrapper.find('#sheet').exists()).toBe(true);
  });

  it('hides the older sheet, a decoration, from screen readers', () => {
    const wrapper = mount(FolderPanel, { props: { title: 'History' } });
    const decoration = wrapper.get('[aria-hidden="true"]');
    expect(decoration.text()).toBe('');
  });
});
