import React, { useCallback, useState } from 'react';
import type { DiaryEntry } from '../../../src/types';
import { localIsoDate } from '../../../src/utils/localDate';
import { Await } from '../components';
import { useReader, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { DiaryCalendarSheet } from './DiaryCalendarSheet';
import { DiaryPageEditor } from './DiaryPageEditor';
import { DiaryPager } from './DiaryPager';
import { diaryLabel, neighbour, pageDates } from './diaryPages';

interface BodyProps {
  entries: DiaryEntry[];
  projectId: number;
  today: string;
  reload: () => void;
}

/** Which page is on screen and whether the calendar is open; `go` changes the page and closes the calendar. */
function useDiaryNavigation(entries: DiaryEntry[], today: string) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const go = (next: string) => {
    setChosen(next);
    setSheetOpen(false);
  };
  return {
    date: chosen ?? today,
    dates: pageDates(entries, today),
    sheetOpen,
    setSheetOpen,
    go,
  };
}

const DiaryBody: React.FC<BodyProps> = ({ entries, projectId, today, reload }) => {
  const reader = useReader();
  const { date, dates, sheetOpen, setSheetOpen, go } = useDiaryNavigation(entries, today);

  const content = entries.find((entry) => entry.entry_date === date)?.content ?? '';
  return (
    <>
      <DiaryPager
        label={diaryLabel(date, today)}
        previous={neighbour(dates, date, -1)}
        next={neighbour(dates, date, 1)}
        onGo={go}
        onOpenCalendar={() => setSheetOpen(true)}
      />
      {/* Keyed by the page only: a reload after saving keeps the text and the "saved" note on screen. */}
      <DiaryPageEditor
        key={date}
        projectId={projectId}
        date={date}
        current={content}
        writer={reader.writer}
        isToday={date === today}
        waiting={reader.pendingDiaryDates(projectId).includes(date)}
        onSaved={reload}
      />
      {sheetOpen && (
        <DiaryCalendarSheet
          current={date}
          today={today}
          datesWithPage={dates}
          onPick={go}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </>
  );
};

/**
 * The diary of a project, one page at a time: arrows for the page before and after, and the date opens a calendar
 * to jump. Today's page is always there to write.
 *
 * @example <DiaryTab projectId={3} />
 */
export const DiaryTab: React.FC<{ projectId: number; today?: string }> = ({ projectId, today = localIsoDate() }) => {
  const reader = useReader();
  // A sync can end with the diary open: read again, or saving would put the old page over the computer's (#244).
  const changes = useWorkspace().workspace?.changeCount();
  const diary = useLoaded(
    useCallback(() => reader.listDiary(projectId), [reader, projectId]),
    changes,
  );
  const reload = diary.state === 'ready' ? diary.reload : () => undefined;
  return (
    <Await loaded={diary}>
      {(entries) => <DiaryBody entries={entries} projectId={projectId} today={today} reload={reload} />}
    </Await>
  );
};
