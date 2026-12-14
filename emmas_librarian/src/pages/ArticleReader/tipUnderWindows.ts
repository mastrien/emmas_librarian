// react-pdf-highlighter listens to the document and closes its popup on any Escape, even one meant for a window or
// drawer above it, which threw away the note being typed (Arca 418). Its listener is the instance's `handleKeyDown`,
// added only after the PDF loads, so replacing it from the ref is in time.
type KeyListening = { handleKeyDown?: (event: KeyboardEvent) => void };

const guarded = new WeakSet<object>();

/**
 * Leaves Escape to whatever is open over the highlighter; with nothing over it, the popup closes as before.
 *
 * @example <PdfHighlighter ref={(highlighter) => keepTipUnderWindows(highlighter)} … />
 */
export function keepTipUnderWindows(highlighter: object | null): void {
  if (!highlighter || guarded.has(highlighter)) return;
  const target = highlighter as KeyListening;
  const closeTip = target.handleKeyDown;
  if (!closeTip) return;
  guarded.add(highlighter);
  target.handleKeyDown = (event) => {
    if (!document.querySelector('[aria-modal="true"]')) closeTip(event);
  };
}
