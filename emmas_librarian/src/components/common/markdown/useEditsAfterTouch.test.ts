import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEditsAfterTouch } from './useEditsAfterTouch';

describe('useEditsAfterTouch', () => {
  it('reports a change made before the person reaches the editor as normalization', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useEditsAfterTouch(onChange));

    result.current.onChange('reescrito', false);

    expect(onChange).toHaveBeenCalledWith('reescrito', true);
  });

  it.each(['onFocusCapture', 'onPointerDownCapture'] as const)('counts a change as an edit after %s', (event) => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useEditsAfterTouch(onChange));

    result.current.touch[event]();
    result.current.onChange('digitado', false);

    expect(onChange).toHaveBeenCalledWith('digitado', false);
  });
});
