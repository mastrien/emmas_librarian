import React, { useState } from 'react';
import { Sheet } from '../Sheet';
import { formatDiaryDay, monthGrid, neighbourMonth } from './diaryPages';

interface DiaryCalendarSheetProps {
  /** The date on screen: the calendar opens on its month. */
  current: string;
  today: string;
  /** Dates that have a page; they are marked with a dot. */
  datesWithPage: string[];
  /** Where writing is possible a day without a page can be opened too, to write it. */
  canWriteAnyDay: boolean;
  onPick: (date: string) => void;
  onClose: () => void;
}

/**
 * A month of the diary as a sheet over the screen, with arrows to the months around it: tap a day to go to its page,
 * or "Ir para hoje".
 *
 * @example <DiaryCalendarSheet current="2026-11-21" today="2026-11-21" datesWithPage={dates} canWriteAnyDay onPick={go} onClose={close} />
 */
export const DiaryCalendarSheet: React.FC<DiaryCalendarSheetProps> = (props) => {
  const [month, setMonth] = useState(props.current);
  const grid = monthGrid(month);
  return (
    <Sheet title="Escolher página do diário" onClose={props.onClose}>
      <div className="m-pager">
        <button aria-label="Mês anterior" onClick={() => setMonth(neighbourMonth(month, -1))}>
          ‹
        </button>
        <h3 className="m-calendar__month" aria-live="polite">
          {grid.title}
        </h3>
        <button aria-label="Próximo mês" onClick={() => setMonth(neighbourMonth(month, 1))}>
          ›
        </button>
      </div>
      <div className="m-calendar">
        {Array.from({ length: grid.leadingBlanks }, (_unused, index) => (
          <span key={`blank-${index}`} />
        ))}
        {grid.days.map((day) => (
          <DayButton key={day} day={day} {...props} />
        ))}
      </div>
      <button className="m-button" onClick={() => props.onPick(props.today)}>
        Ir para hoje
      </button>
    </Sheet>
  );
};

/** What a screen reader says for a day: the whole date, and whether it has a page or is the one open now. */
function dayLabel(day: string, hasPage: boolean, isOpen: boolean): string {
  return [`Dia ${formatDiaryDay(day)}`, hasPage ? 'com página' : '', isOpen ? 'aberto agora' : '']
    .filter(Boolean)
    .join(', ');
}

const DayButton: React.FC<DiaryCalendarSheetProps & { day: string }> = (props) => {
  const has = props.datesWithPage.includes(props.day);
  const classes = [has ? 'has-page' : '', props.day === props.current ? 'is-current' : ''].filter(Boolean).join(' ');
  return (
    <button
      aria-label={dayLabel(props.day, has, props.day === props.current)}
      aria-current={props.day === props.today ? 'date' : undefined}
      disabled={!has && !props.canWriteAnyDay}
      className={classes}
      onClick={() => props.onPick(props.day)}
    >
      {Number(props.day.slice(8))}
    </button>
  );
};
