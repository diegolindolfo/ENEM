import { describe, expect, it } from 'vitest';
import { getFocusableElements } from '../useDialogFocusTrap';

type FakeEl = {
  attrs: Record<string, string | null>;
  hiddenAncestor: boolean;
  hasAttribute: (name: string) => boolean;
  getAttribute: (name: string) => string | null;
  closest: (selector: string) => FakeEl | null;
};

function makeFakeEl(
  attrs: Record<string, string | null> = {},
  hiddenAncestor = false
): FakeEl {
  const el: FakeEl = {
    attrs,
    hiddenAncestor,
    hasAttribute: (name) => Object.prototype.hasOwnProperty.call(attrs, name) && attrs[name] !== null,
    getAttribute: (name) => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
    closest: (selector) => {
      if (selector === '[aria-hidden="true"]' && (hiddenAncestor || attrs['aria-hidden'] === 'true')) {
        return el;
      }
      return null;
    },
  };
  return el;
}

describe('getFocusableElements', () => {
  it('inclui controles focáveis e ignora disabled, tabindex=-1 e aria-hidden', () => {
    const btnOk = makeFakeEl();
    const linkOk = makeFakeEl({ href: '/planos' });
    const inputOk = makeFakeEl({ type: 'text' });
    const textareaOk = makeFakeEl();
    const btnDisabled = makeFakeEl({ disabled: '' });
    const tabNeg = makeFakeEl({ tabindex: '-1' });
    const hiddenSelf = makeFakeEl({ 'aria-hidden': 'true' });
    const hiddenChild = makeFakeEl({}, true);

    const container = {
      querySelectorAll: () => [
        btnOk,
        btnDisabled,
        linkOk,
        tabNeg,
        hiddenSelf,
        hiddenChild,
        inputOk,
        textareaOk,
      ],
    } as unknown as HTMLElement;

    const result = getFocusableElements(container);
    expect(result).toEqual([btnOk, linkOk, inputOk, textareaOk]);
  });
});
