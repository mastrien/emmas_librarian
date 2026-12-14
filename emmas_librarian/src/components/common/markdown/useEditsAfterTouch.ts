import { useCallback, useRef } from 'react';

type EditorChange = (markdown: string, normalizing: boolean) => void;

/**
 * Marks as normalization whatever the markdown editor changes before the person reaches it. The editor flags the
 * rewrite of what it loads, but not all of them: a bare address became a link in a second, unflagged change, so
 * opening a page written elsewhere saved it by itself (Arca 424). `touch` goes on the element around the editor.
 *
 * Usage:
 *   const edits = useEditsAfterTouch(save);
 *   <div {...edits.touch}><MDXEditor onChange={edits.onChange} /></div>
 */
export function useEditsAfterTouch(onChange: EditorChange) {
  const touched = useRef(false);
  const mark = useCallback(() => {
    touched.current = true;
  }, []);
  return {
    onChange: (markdown: string, normalizing: boolean) => onChange(markdown, normalizing || !touched.current),
    // Focus covers typing, pasting and the keyboard on the formatting bar; the pointer covers what does not focus.
    touch: { onFocusCapture: mark, onPointerDownCapture: mark },
  };
}
