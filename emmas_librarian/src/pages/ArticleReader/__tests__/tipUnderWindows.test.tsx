import { PdfHighlighter } from 'react-pdf-highlighter';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepTipUnderWindows } from '../tipUnderWindows';

// The real class, so a library that renames its key handler fails here and not in the reader.
type Highlighter = { handleKeyDown: (event: KeyboardEvent) => void; hideTipAndSelection: () => void };

function guardedHighlighter() {
  const highlighter = new (PdfHighlighter as unknown as new (props: object) => Highlighter)({});
  highlighter.hideTipAndSelection = vi.fn();
  keepTipUnderWindows(highlighter);
  keepTipUnderWindows(highlighter); // the ref callback runs again on every render
  return highlighter;
}

const escape = () => new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' });

describe('keepTipUnderWindows (Arca 418)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('lets Escape close the highlight popup when nothing is over it', () => {
    const highlighter = guardedHighlighter();

    highlighter.handleKeyDown(escape());

    expect(highlighter.hideTipAndSelection).toHaveBeenCalledOnce();
  });

  it('keeps the popup while a window or drawer is open over it', () => {
    const highlighter = guardedHighlighter();
    document.body.innerHTML = '<div role="dialog" aria-modal="true"></div>';

    highlighter.handleKeyDown(escape());

    expect(highlighter.hideTipAndSelection).not.toHaveBeenCalled();
  });

  it('ignores an empty ref', () => {
    expect(() => keepTipUnderWindows(null)).not.toThrow();
  });
});
