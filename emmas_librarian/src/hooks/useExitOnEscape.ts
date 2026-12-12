import { useEffect } from 'react';
import { isTextEntry } from '../utils/isTextEntry';

// What takes Escape for itself: any window or drawer, and the popup react-pdf-highlighter opens on a selection.
const OVERLAYS = '[role="dialog"], .PdfHighlighter__tip-container';

/**
 * Escape leaves the screen, unless text is being typed or something is open over it (that closes first).
 * It listens in the capture phase so it sees what was open before those close themselves on the same key.
 *
 * @example useExitOnEscape(() => navigate(`/projects/${projectId}`))
 */
export function useExitOnEscape(onExit: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (isTextEntry(e.target) || document.querySelector(OVERLAYS)) return;
      onExit();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onExit]);
}
