import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import type { Article } from '../../../../src/types';
import { SessionProvider } from '../../session/SessionContext';
import { articleLink } from '../articleLink';
import { DiaryPageEditor } from '../DiaryPageEditor';
import { FakeProjectReader } from './fakes/FakeProjectReader';

const article = (id: number, title: string, doi?: string) => ({ id, project_id: 1, title, doi }) as Article;

const renderEditor = (reader: FakeProjectReader, waiting = false) =>
  render(
    <SessionProvider reader={reader} leave={() => undefined}>
      <DiaryPageEditor
        projectId={1}
        date="2026-11-21"
        current="Li  hoje."
        writer={reader.writer!}
        savedNote="Salvo no celular."
        isToday
        waiting={waiting}
        onSaved={() => undefined}
      />
    </SessionProvider>,
  );

describe('articleLink', () => {
  it('links to the DOI, keeping brackets of the title from breaking the link', () => {
    expect(articleLink({ title: 'A [B]', doi: '10.1/(x)' })).toBe('[A \\[B\\]](<https://doi.org/10.1/(x)>)');
  });

  it('writes the title alone when there is no DOI', () => {
    expect(articleLink({ title: 'Sem DOI' })).toBe('*Sem DOI*');
  });
});

describe('DiaryPageEditor', () => {
  it('puts the chosen article’s link where the cursor is', async () => {
    const reader = new FakeProjectReader();
    reader.listArticles = async () => [article(1, 'Ansiedade', '10.1/a')];
    renderEditor(reader);
    const page = screen.getByLabelText<HTMLTextAreaElement>('Página de hoje');
    page.setSelectionRange(3, 3);

    fireEvent.click(screen.getByRole('button', { name: 'Inserir link de artigo' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ansiedade' }));

    expect(page.value).toBe('Li [Ansiedade](<https://doi.org/10.1/a>) hoje.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the list of articles without touching the page', async () => {
    const reader = new FakeProjectReader();
    reader.listArticles = async () => [];
    renderEditor(reader);

    fireEvent.click(screen.getByRole('button', { name: 'Inserir link de artigo' }));
    await screen.findByText('Nenhum artigo neste projeto.');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('says a page still waits for the computer', () => {
    renderEditor(new FakeProjectReader(), true);

    expect(screen.getByText('Escrito no celular · aguardando o computador')).toBeInTheDocument();
  });
});
