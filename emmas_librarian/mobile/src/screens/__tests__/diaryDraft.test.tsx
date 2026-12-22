import { render, screen, fireEvent, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { SessionProvider } from '../../session/SessionContext';
import { DraftStoreProvider, MemoryDraftStore, draftKey } from '../../session/DraftStore';
import { DiaryPageEditor } from '../DiaryPageEditor';
import { DRAFT_DELAY_MS } from '../usePageDraft';
import { FakeProjectReader } from './fakes/FakeProjectReader';

const KEY = draftKey('desktop', 1, '2026-11-21');

const editor = (reader: FakeProjectReader, store: MemoryDraftStore, current = 'Li hoje.') => (
  <SessionProvider reader={reader} leave={() => undefined}>
    <DraftStoreProvider store={store}>
      <DiaryPageEditor
        projectId={1}
        date="2026-11-21"
        current={current}
        writer={reader.writer!}
        savedNote="Salvo no computador."
        isToday
        onSaved={() => undefined}
      />
    </DraftStoreProvider>
  </SessionProvider>
);

const type = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Página de hoje' }), { target: { value: text } });
const pause = () => act(() => void vi.advanceTimersByTime(DRAFT_DELAY_MS));

describe('the draft of a diary page (Arca decision 8)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps what is typed on the phone after a pause, with the text the page had', () => {
    const store = new MemoryDraftStore();
    render(editor(new FakeProjectReader(), store));

    type('Li hoje. E mais.');
    expect(store.read(KEY)).toBeNull();
    pause();

    expect(store.read(KEY)).toEqual({ text: 'Li hoje. E mais.', base: 'Li hoje.' });
    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo');
  });

  it('brings the draft back when the page is opened again, still not saved', () => {
    const store = new MemoryDraftStore();
    const first = render(editor(new FakeProjectReader(), store));
    type('Rascunho que ia se perder');
    pause();
    first.unmount();

    render(editor(new FakeProjectReader(), store));

    expect(screen.getByRole('textbox', { name: 'Página de hoje' })).toHaveValue('Rascunho que ia se perder');
    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('keeps the last keys too when the page is left before the pause ends', () => {
    const store = new MemoryDraftStore();
    const first = render(editor(new FakeProjectReader(), store));
    type('Última frase');
    first.unmount();

    expect(store.read(KEY)?.text).toBe('Última frase');
  });

  it('writes the draft as soon as the app goes to the background', () => {
    const store = new MemoryDraftStore();
    render(editor(new FakeProjectReader(), store));
    type('Antes de o Android encerrar');

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(store.read(KEY)?.text).toBe('Antes de o Android encerrar');
  });

  it('does not keep a draft while the app stays in the foreground', () => {
    const store = new MemoryDraftStore();
    render(editor(new FakeProjectReader(), store));
    type('Ainda na tela');

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(store.read(KEY)).toBeNull();
  });

  it('forgets the draft once the page is saved, and does not write it again', async () => {
    const store = new MemoryDraftStore();
    render(editor(new FakeProjectReader(), store));
    type('Texto final');
    pause();
    expect(store.read(KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS * 2)));

    expect(store.read(KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Salvo no computador.');
  });

  it('does not bring a saved page back as a draft when the editor closes before the page reloads', async () => {
    const store = new MemoryDraftStore();
    const shown = render(editor(new FakeProjectReader(), store));
    type('Texto salvo');
    pause();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));

    shown.unmount();

    expect(store.read(KEY)).toBeNull();
  });

  it('forgets the draft when the text goes back to what the page says', () => {
    const store = new MemoryDraftStore();
    render(editor(new FakeProjectReader(), store));
    type('Outro texto');
    pause();

    type('Li hoje.');
    pause();

    expect(store.read(KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('keeps the draft when saving fails, and says so as an error', async () => {
    const store = new MemoryDraftStore();
    const reader = new FakeProjectReader();
    reader.failWrites = true;
    render(editor(reader, store));
    type('Não pode se perder');
    pause();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS)));

    expect(store.read(KEY)?.text).toBe('Não pode se perder');
    expect(screen.getByRole('status')).toHaveTextContent('Não foi possível salvar. Tente de novo.');
    expect(screen.getByRole('status')).toHaveClass('m-diary__result--failed');
  });

  it('keeps the unsaved part of what was typed while the save was under way, and does not say it is saved', async () => {
    const store = new MemoryDraftStore();
    const reader = new FakeProjectReader();
    let finish: () => void = () => undefined;
    reader.writer!.saveDiaryEntry = () => new Promise<void>((resolve) => (finish = resolve));
    render(editor(reader, store));
    type('AB');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    type('ABC');
    await act(async () => {
      finish();
      await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS);
    });

    expect(store.read(KEY)?.text).toBe('ABC');
    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('keeps one draft per library, so a new library with the same project number does not inherit it', () => {
    const store = new MemoryDraftStore();
    const first = new FakeProjectReader();
    first.libraryId = 'aparelho-1';
    const shown = render(editor(first, store));
    type('Da biblioteca antiga');
    shown.unmount();
    const second = new FakeProjectReader();
    second.libraryId = 'aparelho-2';

    render(editor(second, store));

    expect(screen.getByRole('textbox', { name: 'Página de hoje' })).toHaveValue('Li hoje.');
    expect(store.read(draftKey('aparelho-1', 1, '2026-11-21'))?.text).toBe('Da biblioteca antiga');
  });

  it('remembers which page text the draft was written against, even after it is reopened without typing', () => {
    const store = new MemoryDraftStore();
    store.write(KEY, { text: 'Meu rascunho', base: 'Texto antigo' });
    const shown = render(editor(new FakeProjectReader(), store, 'Texto novo do computador'));
    pause();
    shown.unmount();

    expect(store.read(KEY)).toEqual({ text: 'Meu rascunho', base: 'Texto antigo' });
  });

  it('keeps warning that the page changed while the draft is edited, and keeps the page text it started from', () => {
    const store = new MemoryDraftStore();
    store.write(KEY, { text: 'Meu rascunho', base: 'Texto antigo' });
    render(editor(new FakeProjectReader(), store, 'Texto novo do computador'));

    type('Meu rascunho, editado');
    pause();

    expect(screen.getByRole('status')).toHaveTextContent('a página mudou desde que você escreveu');
    expect(store.read(KEY)).toEqual({ text: 'Meu rascunho, editado', base: 'Texto antigo' });
  });

  it('shows a newer page that a sync brings in while the person has not typed (issue #242)', () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));

    shown.rerender(editor(reader, store, 'nova do computador'));

    expect(screen.getByRole('textbox', { name: 'Página de hoje' })).toHaveValue('nova do computador');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/^$/);
  });

  it('keeps what the person typed when the page changes under them, and says the page changed', () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    type('velha, mais o que escrevi');

    shown.rerender(editor(reader, store, 'nova do computador'));

    expect(screen.getByRole('textbox', { name: 'Página de hoje' })).toHaveValue('velha, mais o que escrevi');
    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo · a página mudou desde que você escreveu');
  });

  it('does not say the page changed after the person saved and the page came back as they saved it', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    type('velha e mais');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));

    shown.rerender(editor(reader, store, 'velha e mais'));
    type('velha e mais ainda');

    expect(screen.getByRole('status')).toHaveTextContent(/^Rascunho não salvo$/);
  });

  const saveTyped = async (text: string) => {
    type(text);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
  };
  const box = () => screen.getByRole('textbox', { name: 'Página de hoje' });

  it('follows a newer page again once the saved one is on screen, and stops saying saved (issue #244)', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('o que salvei');
    shown.rerender(editor(reader, store, 'o que salvei'));
    expect(screen.getByRole('status')).toHaveTextContent('Salvo no computador.');

    shown.rerender(editor(reader, store, 'nova do computador'));

    expect(box()).toHaveValue('nova do computador');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/^$/);
  });

  it('warns about nothing when the person writes on top of the newer page it is following', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('o que salvei');
    shown.rerender(editor(reader, store, 'o que salvei'));
    shown.rerender(editor(reader, store, 'nova do computador'));

    type('nova do computador, e mais');

    expect(screen.getByRole('status')).toHaveTextContent(/^Rascunho não salvo$/);
  });

  it('keeps as a draft the saved text typed again after the page went back to the old one', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('recusado');
    shown.rerender(editor(reader, store, 'recusado'));
    shown.rerender(editor(reader, store, 'velha'));

    type('recusado');
    pause();

    expect(store.read(KEY)).toEqual({ text: 'recusado', base: 'velha' });
  });

  it('saves over the page on screen, not over what it once sent, after a sync brought another', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const save = vi.spyOn(reader.writer!, 'saveDiaryEntry');
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('um');
    shown.rerender(editor(reader, store, 'nova do computador'));

    await saveTyped('dois');

    expect(save).toHaveBeenLastCalledWith(1, '2026-11-21', 'dois', 'nova do computador');
  });

  it('stops saying saved when the page goes back to the old text, as when the computer rejects it', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('recusado');
    shown.rerender(editor(reader, store, 'recusado'));

    shown.rerender(editor(reader, store, 'velha'));

    expect(box()).toHaveValue('velha');
    expect(screen.getByRole('status')).toHaveTextContent(/^$/);
  });

  it('keeps the saved text and warns when another page arrives before the saved one (issue #244)', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('o que salvei');

    shown.rerender(editor(reader, store, 'nova do computador'));
    expect(box()).toHaveValue('o que salvei');
    expect(screen.getByRole('status')).toHaveTextContent('a página mudou desde que você escreveu');
    shown.unmount();

    expect(store.read(KEY)).toEqual({ text: 'o que salvei', base: 'o que salvei' });
  });

  it('keeps what was typed back to the old text while a second save is under way', async () => {
    const reader = new FakeProjectReader();
    const store = new MemoryDraftStore();
    const shown = render(editor(reader, store, 'velha'));
    await saveTyped('um');
    shown.rerender(editor(reader, store, 'um'));
    let finish: () => void = () => undefined;
    reader.writer!.saveDiaryEntry = () => new Promise<void>((resolve) => (finish = resolve));
    await saveTyped('um dois');

    type('um');
    await act(async () => finish());
    shown.rerender(editor(reader, store, 'um dois'));

    expect(box()).toHaveValue('um');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('warns when the page changed elsewhere after the draft was written', () => {
    const store = new MemoryDraftStore();
    store.write(KEY, { text: 'Meu rascunho', base: 'Texto antigo' });

    render(editor(new FakeProjectReader(), store, 'Texto novo do computador'));

    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo · a página mudou desde que você escreveu');
  });

  it('ignores a draft equal to the page, and drafts of other pages', () => {
    const store = new MemoryDraftStore();
    store.write(KEY, { text: 'Li hoje.', base: 'Li hoje.' });
    store.write(draftKey('desktop', 1, '2026-11-20'), { text: 'Ontem', base: '' });

    render(editor(new FakeProjectReader(), store));

    expect(screen.getByRole('textbox', { name: 'Página de hoje' })).toHaveValue('Li hoje.');
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('shows the answer in the same bar as the buttons, so it is in reach with the keyboard open', async () => {
    render(editor(new FakeProjectReader(), new MemoryDraftStore()));
    type('Algo novo');

    const bar = screen.getByRole('button', { name: 'Salvar' }).closest('.m-diary__bar');
    expect(bar).not.toBeNull();
    expect(bar).toContainElement(screen.getByRole('status'));
    expect(bar).toContainElement(screen.getByRole('button', { name: 'Inserir link de artigo' }));
  });
});
