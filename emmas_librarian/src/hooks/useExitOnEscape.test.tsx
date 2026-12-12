import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useExitOnEscape } from './useExitOnEscape';

const pressEscape = (target: Element | Window = window) => fireEvent.keyDown(target, { key: 'Escape' });

describe('useExitOnEscape', () => {
  it('leaves on Escape and ignores other keys', () => {
    const onExit = vi.fn();
    renderHook(() => useExitOnEscape(onExit));

    fireEvent.keyDown(window, { key: 'Enter' });
    pressEscape();

    expect(onExit).toHaveBeenCalledTimes(1);
  });

  // Holding the key must not close a window and then leave the screen as well.
  it('ignores the repeats of a key being held', () => {
    const onExit = vi.fn();
    renderHook(() => useExitOnEscape(onExit));

    fireEvent.keyDown(window, { key: 'Escape', repeat: true });

    expect(onExit).not.toHaveBeenCalled();
  });

  it('stays while text is being typed', () => {
    const onExit = vi.fn();
    renderHook(() => useExitOnEscape(onExit));
    render(<input aria-label="nota" />);

    pressEscape(screen.getByLabelText('nota'));

    expect(onExit).not.toHaveBeenCalled();
  });

  it.each([
    ['a window', <div key="d" role="dialog" />],
    ['the highlight popup', <div key="t" className="PdfHighlighter__tip-container" />],
  ])('leaves %s to close itself first', (_what, overlay) => {
    const onExit = vi.fn();
    renderHook(() => useExitOnEscape(onExit));
    const { unmount } = render(overlay);

    pressEscape();
    expect(onExit).not.toHaveBeenCalled();

    unmount();
    pressEscape();
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('stops listening when the screen is gone', () => {
    const onExit = vi.fn();
    renderHook(() => useExitOnEscape(onExit)).unmount();

    pressEscape();

    expect(onExit).not.toHaveBeenCalled();
  });
});
