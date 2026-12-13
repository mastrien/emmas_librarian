import type { ProjectExportSelection } from '../../../src/types/projectExport';
import type { ProjectRows } from './projectRows';
import type { SqlRow } from './rowCopy';

// Arca 264: what leaves the machine is filtered from the rows already read, before anything is written. Whatever
// derives from an article left out (notes, answers, conversations that quote it) goes with it.

const keep = (wanted: boolean, rows: SqlRow[] | undefined): SqlRow[] => (wanted ? (rows ?? []) : []);

// Open access only when the base said so; unknown (added by hand, imported) is treated as restricted.
const isOpen = (article: SqlRow): boolean => Number(article.is_oa) === 1;

function selectArticles(rows: ProjectRows, selection: ProjectExportSelection): SqlRow[] {
  return rows.articles
    .filter((a) => (isOpen(a) ? selection.openArticles : selection.restrictedArticles))
    .filter((a) => selection.trash || !a.deleted_at)
    .map((a) => {
      const withPdf = isOpen(a) ? selection.openPdfs : selection.restrictedPdfs;
      return withPdf ? a : { ...a, local_file_path: null };
    });
}

/** The ids of the articles cited by a stored answer. */
function citedArticles(message: SqlRow): number[] {
  return [...String(message.answer ?? '').matchAll(/"articleId":\s*(\d+)/g)].map((match) => Number(match[1]));
}

// A conversation quotes the PDFs it read, so one that cites an article left out stays home whole.
function selectConversations(rows: ProjectRows, wanted: boolean, articles: Set<number>) {
  const hidden = new Set(
    (rows.askMessages ?? [])
      .filter((m) => citedArticles(m).some((id) => !articles.has(id)))
      .map((m) => Number(m.conversation_id)),
  );
  const conversations = keep(wanted, rows.askConversations).filter((c) => !hidden.has(Number(c.id)));
  const ids = new Set(conversations.map((c) => Number(c.id)));
  return {
    askConversations: conversations,
    askMessages: (rows.askMessages ?? []).filter((m) => ids.has(Number(m.conversation_id))),
  };
}

function selectProject(project: SqlRow, selection: ProjectExportSelection): SqlRow {
  const texts = selection.projectTexts ? {} : { writing_pad: null, about_markdown: null };
  const criteria = selection.screening
    ? {}
    : { screening_inclusion: '', screening_exclusion: '', screening_predicted_order: 0 };
  return { ...project, ...texts, ...criteria };
}

/** Rows that belong to one article, kept only for the articles that go. */
function selectByArticle(rows: ProjectRows, selection: ProjectExportSelection, articles: Set<number>) {
  const ofKept = (wanted: boolean, list: SqlRow[] | undefined) =>
    keep(wanted, list).filter((row) => articles.has(Number(row.article_id)));
  const annotations = ofKept(selection.notes, rows.annotations).filter((a) => selection.trash || !a.deleted_at);
  return {
    annotations,
    highlights: ofKept(selection.notes, rows.highlights),
    pendingHighlights: ofKept(selection.notes, rows.pendingHighlights),
    articleCategories: ofKept(selection.categories, rows.articleCategories),
    categorySelections: ofKept(selection.categories, rows.categorySelections),
    investigationResults: ofKept(selection.investigations, rows.investigationResults),
    screeningDecisions: ofKept(selection.screening, rows.screeningDecisions),
    screeningSuggestions: ofKept(selection.screening, rows.screeningSuggestions),
    prismaArticleOrigins: ofKept(selection.prisma, rows.prismaArticleOrigins),
    prismaStudyLinks: ofKept(selection.prisma, rows.prismaStudyLinks).filter((link) =>
      articles.has(Number(link.study_article_id)),
    ),
  };
}

/**
 * The rows of a project with only the chosen packages.
 *
 * @example selectProjectRows(rows, { ...DEFAULT_EXPORT_SELECTION, diary: false })
 */
export function selectProjectRows(rows: ProjectRows, selection: ProjectExportSelection): ProjectRows {
  const articles = selectArticles(rows, selection);
  const ids = new Set(articles.map((a) => Number(a.id)));
  const monitors = selection.monitors && selection.searchHistory;
  return {
    ...rows,
    project: selectProject(rows.project, selection),
    articles,
    ...selectByArticle(rows, selection, ids),
    ...selectConversations(rows, selection.conversations, ids),
    searchHistory: keep(selection.searchHistory, rows.searchHistory),
    searchMonitors: keep(monitors, rows.searchMonitors),
    searchMonitorSeen: keep(monitors, rows.searchMonitorSeen),
    projectDocs: keep(selection.quickAccess, rows.projectDocs),
    massiveInvs: keep(selection.investigations, rows.massiveInvs),
    investigationAudits: keep(selection.investigations, rows.investigationAudits),
    projCategories: keep(selection.categories, rows.projCategories),
    categoryOptions: keep(selection.categories, rows.categoryOptions),
    screeningLabels: keep(selection.screening, rows.screeningLabels),
    prismaSources: keep(selection.prisma, rows.prismaSources),
    questionSets: keep(selection.questionSets, rows.questionSets),
    diaryEntries: keep(selection.diary, rows.diaryEntries),
    diaryHistory: keep(selection.diaryVersions, rows.diaryHistory),
  };
}
