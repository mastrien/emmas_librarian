import type { PendingPhoneChange } from '../../types/remoteAccess';

const ENTITY_NAMES: { [entity: string]: string } = {
  projects: 'Projeto',
  articles: 'Artigo',
  annotations: 'Anotação',
  highlights: 'Marcação',
  project_diary: 'Página do diário',
  project_documents: 'Link de acesso rápido',
};

const KIND_NAMES: { [kind in PendingPhoneChange['kind']]: string } = {
  insert: 'Adicionar',
  update: 'Alterar',
  delete: 'Excluir',
};

/** The text a row is best known by, for the review list: its title, name or first words. */
function headline(fields: PendingPhoneChange['fields'] | PendingPhoneChange['current']): string {
  if (!fields) return '';
  const text = [
    fields.title,
    fields.name,
    fields.content_text,
    fields.content_markdown,
    fields.content,
    fields.entry_date,
  ].find((value) => typeof value === 'string' && value.trim() !== '');
  return clipped(String(text ?? ''));
}

const clipped = (text: string): string => (text.length > 140 ? `${text.slice(0, 140)}…` : text);

export interface PhoneChangeText {
  kind: string;
  entity: string;
  /** What the phone sent; for a delete, the row it wants to remove. */
  detail: string;
  /** For an alteration or a replacement, what the row says now on this computer. */
  before: string | null;
  destructive: boolean;
}

/** "Método: Survey, em “Revisão sistemática”": the row only has ids, so the computer sends the names. */
function describeAnswer({ article, category, now, sent }: NonNullable<PendingPhoneChange['answer']>): PhoneChangeText {
  const where = `em “${clipped(article)}”`;
  const cleared = sent === null;
  return {
    kind: cleared ? 'Limpar' : now === null ? 'Adicionar' : 'Alterar',
    entity: 'Categoria',
    detail: cleared ? `${category}, ${where}` : `${category}: ${clipped(sent)}, ${where}`,
    before: now !== null && now !== sent ? clipped(now) : null,
    destructive: cleared && now !== null,
  };
}

/**
 * The words the review list shows for a change.
 *
 * @example describePhoneChange({ kind: 'update', entity: 'projects', fields: { name: 'Novo' }, current: { name: 'Antigo' }, … })
 */
export function describePhoneChange(change: PendingPhoneChange): PhoneChangeText {
  if (change.answer) return describeAnswer(change.answer);
  const entity = ENTITY_NAMES[change.entity] ?? change.entity;
  // A change carries only the columns it wrote (#211), so the rest of the name comes from the row itself.
  const sent = headline({ ...change.addition, ...change.current, ...change.fields });
  const now = headline(change.current);
  // One diary page a day: a new page for a day this computer has takes the place of its page (Arca 460).
  const replaces = change.kind === 'insert' && change.current !== null;
  return {
    kind: replaces ? 'Substituir' : KIND_NAMES[change.kind],
    entity,
    detail: change.kind === 'delete' ? now || 'registro sem texto' : sent || 'sem texto',
    before: (change.kind === 'update' || replaces) && now && now !== sent ? now : null,
    destructive: change.kind === 'delete',
  };
}
