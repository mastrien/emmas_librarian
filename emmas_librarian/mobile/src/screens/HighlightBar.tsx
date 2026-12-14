import React, { useState } from 'react';
import { COLOR_LABELS, HIGHLIGHT_COLORS, type HighlightColor } from '../pdf/highlightColors';

interface HighlightBarProps {
  onMark: (color: HighlightColor, note: string) => Promise<void>;
  onCancel: () => void;
}

// The dots are solid so they can be told apart; the mark on the page stays translucent.
const SWATCH: { [color in HighlightColor]: string } = {
  yellow: '#facc15',
  lightgreen: '#4ade80',
  lightblue: '#60a5fa',
  lightpink: '#f472b6',
  plum: '#c084fc',
};

// Pressing a button must not clear the text selected on the page before the click arrives.
const keepSelection = (event: React.MouseEvent) => event.preventDefault();

const NoteButton: React.FC<{ open: boolean; onToggle: () => void }> = ({ open, onToggle }) => (
  <button aria-label="Escrever uma nota" aria-pressed={open} onMouseDown={keepSelection} onClick={onToggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  </button>
);

/**
 * What floats over the PDF when a passage is selected: the colours to mark it with, and a note to go with it.
 *
 * @example <HighlightBar onMark={mark} onCancel={clear} />
 */
export const HighlightBar: React.FC<HighlightBarProps> = ({ onMark, onCancel }) => {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const mark = (color: HighlightColor) => void onMark(color, note.trim()).catch(() => setFailed(true));
  return (
    <div className="m-highlightbar" role="toolbar" aria-label="Marcar trecho">
      {noting && (
        <input
          className="m-input"
          aria-label="Nota (opcional)"
          autoFocus
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      )}
      <div className="m-highlightbar__colors">
        {HIGHLIGHT_COLORS.map((color) => (
          <button
            key={color}
            aria-label={`Marcar de ${COLOR_LABELS[color].toLowerCase()}`}
            onMouseDown={keepSelection}
            onClick={() => mark(color)}
          >
            <span style={{ background: SWATCH[color] }} />
          </button>
        ))}
        <NoteButton open={noting} onToggle={() => setNoting(!noting)} />
        {noting && (
          <button aria-label="Cancelar" onClick={onCancel}>
            ✕
          </button>
        )}
      </div>
      {failed && (
        <p className="m-note m-note--error" role="alert">
          Não foi possível marcar. Tente de novo.
        </p>
      )}
    </div>
  );
};
