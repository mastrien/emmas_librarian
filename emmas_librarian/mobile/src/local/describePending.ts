import type { SyncedEntity } from '../../../core/sync/syncedTables';
import { firstAuthorSurname } from '../../../src/utils/authors';
import { highlightPage } from '../pdf/highlightPage';
import type { LocalLibrary } from './LocalLibrary';
import type { LocalRow, OutboxEntry } from './libraryState';

export interface PendingChange {
  id: string;
  sign: '+' | '~' | '−';
  label: string;
}

const NOUNS: { [entity in SyncedEntity]: { added: string; changed: string; removed: string } } = {
  projects: { added: 'Projeto novo', changed: 'Projeto alterado', removed: 'Excluir projeto' },
  articles: { added: 'Artigo novo', changed: 'Artigo alterado', removed: 'Excluir artigo' },
  annotations: { added: 'Anotação nova', changed: 'Anotação alterada', removed: 'Excluir anotação' },
  highlights: { added: 'Marcação nova', changed: 'Marcação alterada', removed: 'Excluir marcação' },
  project_diary: { added: 'Página do diário', changed: 'Página do diário', removed: 'Excluir página do diário' },
  project_documents: { added: 'Link novo', changed: 'Link alterado', removed: 'Excluir link' },
  project_categories: { added: 'Categoria nova', changed: 'Categoria alterada', removed: 'Excluir categoria' },
  project_category_options: { added: 'Opção nova', changed: 'Opção alterada', removed: 'Excluir opção' },
  sync_category_answers: { added: 'Categoria', changed: 'Categoria', removed: 'Excluir categoria do artigo' },
};

/** "Oliveira 2022" where the article says who and when, else its title. */
function shortName(article: LocalRow): string {
  const surname = firstAuthorSurname({ authors: article.authors as string | null, csl_json: article.csl_json });
  return surname ? [surname, article.year].filter(Boolean).join(' ') : String(article.title);
}

const diaryDay = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

/** What the change is about, in the words of the row it touches. */
function subjectOf(library: LocalLibrary, entity: SyncedEntity, row: LocalRow): string {
  if (entity === 'project_diary') return diaryDay(String(row.entry_date));
  if (entity === 'projects' || entity === 'project_categories' || entity === 'project_category_options')
    return String(row.name);
  if (entity === 'articles' || entity === 'project_documents') return String(row.title);
  const article = library.find('articles', String(row.article_id));
  if (entity === 'sync_category_answers') {
    const category = library.find('project_categories', String(row.category_id));
    return [category?.name, article && shortName(article)].filter(Boolean).join(', ');
  }
  const page = entity === 'highlights' ? highlightPage(row.position_data) : null;
  return [article ? shortName(article) : null, page ? `p. ${page}` : null].filter(Boolean).join(', ');
}

/** One change of the outbox, in words. */
export function describeChange(library: LocalLibrary, { operation, undo }: OutboxEntry): PendingChange {
  const { entity, kind, uuid, opId } = operation;
  const before = undo.action === 'restore' ? undo.row : undefined;
  // The row as that change left it: an update carries only the columns it wrote, a removal carries none.
  const known = before ?? library.find(entity, uuid);
  const row = operation.fields ? ({ ...known, ...operation.fields } as LocalRow) : known;
  const nouns = NOUNS[entity];
  const [sign, noun] =
    kind === 'insert'
      ? (['+', nouns.added] as const)
      : kind === 'delete'
        ? (['−', nouns.removed] as const)
        : (['~', nouns.changed] as const);
  const subject = row ? subjectOf(library, entity, row) : '';
  return { id: opId, sign, label: subject ? `${noun} · ${subject}` : noun };
}

/**
 * The changes waiting for the computer, one line each, in the order they were made.
 *
 * @example describePending(library) // [{ sign: '+', label: 'Página do diário · 21 de novembro', id: '…' }]
 */
export function describePending(library: LocalLibrary): PendingChange[] {
  return library.state.outbox.map((entry) => describeChange(library, entry));
}
