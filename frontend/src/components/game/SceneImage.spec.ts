import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import SceneImage from './SceneImage.vue';

// jsdom has no showModal(): these stand-ins only set and remove "open".
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});

afterEach(() => {
  document.body.innerHTML = '';
});

function mountImage() {
  const wrapper = mount(SceneImage, {
    props: { src: '/api/images/study.png', alt: 'Scene of The Locked Study' },
    attrs: { class: 'w-full' },
    attachTo: document.body,
  });
  return { wrapper, dialog: document.querySelector('dialog')! };
}

describe('SceneImage (F6)', () => {
  it('shows the same image whole after a click, and not before', async () => {
    const { wrapper, dialog } = mountImage();
    expect(dialog.open).toBe(false);

    await wrapper.get('button').trigger('click');

    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe(
      '/api/images/study.png',
    );
    wrapper.unmount();
  });

  it('closes with the button or a click on the image', async () => {
    const { wrapper, dialog } = mountImage();
    for (const target of ['button', 'img']) {
      await wrapper.get('button').trigger('click');
      expect(dialog.open).toBe(true);
      dialog.querySelector<HTMLElement>(target)!.click();
      expect(dialog.open).toBe(false);
    }
    wrapper.unmount();
  });

  it('puts the classes of the caller on the thumbnail', () => {
    const { wrapper } = mountImage();
    expect(wrapper.get('button').classes()).toContain('w-full');
    wrapper.unmount();
  });
});
