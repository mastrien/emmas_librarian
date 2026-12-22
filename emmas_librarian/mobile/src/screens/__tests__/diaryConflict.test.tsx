import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { DiaryConflictError } from '../../reader/diaryConflict';
import { SessionProvider } from '../../session/SessionContext';
import { DiaryTab } from '../DiaryTab';
import { FakeProjectReader } from './fakes/FakeProjectReader';

const TODAY = '2026-11-21';

/** A library that refuses a save over a page its writer has not seen, as the desktop and the phone's own do. */
class FakeCheckingReader extends FakeProjectReader {
  /** Holds the next answers of `listDiary`, to save again before the page is read back. */
  slowReads = false;

  constructor() {
    super();
    const save = this.writer!.saveDiaryEntry;
    this.writer!.saveDiaryEntry = async (projectId, date, content, expected) => {
      if (expected !== undefined && expected !== this.page()) throw new DiaryConflictError(date);
      await save(projectId, date, content);
    };
    const list = this.listDiary;
    this.listDiary = (projectId) => (this.slowReads ? new Promise(() => undefined) : list(projectId));
  }

  page = (): string => this.diary.find((entry) => entry.entry_date === TODAY)?.content ?? '';

  /** What the computer does behind the phone's back. */
  writeElsewhere(content: string): void {
    this.diary = [{ id: 1, project_id: 1, entry_date: TODAY, content }];
  }
}

async function openPage(content: string) {
  const reader = new FakeCheckingReader();
  reader.writeElsewhere(content);
  render(
    <SessionProvider reader={reader} leave={() => undefined}>
      <DiaryTab projectId={1} today={TODAY} />
    </SessionProvider>,
  );
  const box = await screen.findByRole('textbox', { name: 'Página de hoje' });
  const save = async (text: string) => {
    fireEvent.change(box, { target: { value: text } });
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Salvar' })));
  };
  return { reader, box, save };
}

describe('saving a page that changed out of sight (issue #250)', () => {
  it('writes nothing, keeps the text and says the page changed; saving again then goes through', async () => {
    const { reader, box, save } = await openPage('velha');
    reader.writeElsewhere('do computador');

    await save('velha e minha');

    expect(reader.page()).toBe('do computador');
    expect(box).toHaveValue('velha e minha');
    expect(screen.getByRole('status')).toHaveTextContent('a página mudou desde que você escreveu');

    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Salvar' })));

    expect(reader.page()).toBe('velha e minha');
    expect(screen.getByRole('status')).toHaveTextContent('Salvo no computador.');
  });

  it('does not take its own last save for a change made elsewhere, even before the page is read back', async () => {
    const { reader, save } = await openPage('velha');
    reader.slowReads = true;

    await save('um');
    await save('um dois');

    expect(reader.page()).toBe('um dois');
    expect(screen.getByRole('status')).toHaveTextContent('Salvo no computador.');
  });

  it('checks against the page read back, once it is, and not against what it once sent', async () => {
    const { reader, save } = await openPage('velha');
    await save('um');
    await save('velha');

    await save('três');

    expect(reader.page()).toBe('três');
  });

  it('is not stuck when the page went back to the old text before its own save was read', async () => {
    const { reader, save } = await openPage('velha');
    reader.slowReads = true;
    await save('um');
    reader.writeElsewhere('velha');
    await save('dois');
    expect(reader.page()).toBe('velha');

    await save('dois!');

    expect(reader.page()).toBe('dois!');
  });

  it('still saves after a failed attempt', async () => {
    const { reader, save } = await openPage('velha');
    reader.failWrites = true;
    await save('um');
    expect(screen.getByRole('status')).toHaveTextContent('Não foi possível salvar');
    reader.failWrites = false;

    await save('um dois');

    expect(reader.page()).toBe('um dois');
  });
});
