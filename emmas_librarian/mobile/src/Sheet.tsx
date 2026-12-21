import React, { useId, useRef } from 'react';
import { useBackToClose, useDialogFocus } from './sheetBehavior';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * A panel over the screen: its title and an X always in view, and the content scrolls under them. Escape, the
 * Android back button, a tap outside and the X all close it; the focus stays inside while it is open.
 *
 * @example <Sheet title="Marcações deste PDF" onClose={close}><MarkList /></Sheet>
 */
export const Sheet: React.FC<SheetProps> = ({ title, onClose, children }) => {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useBackToClose(onClose);
  useDialogFocus(dialog, onClose);
  return (
    <div className="m-sheet" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={dialog}
        className="m-sheet__body"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="m-sheet__header">
          <h2 id={titleId}>{title}</h2>
          <button className="m-sheet__close" aria-label="Fechar" onClick={onClose}>
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  );
};
