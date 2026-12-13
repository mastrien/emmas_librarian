import type Database from 'better-sqlite3';
import { rowsOfProject, type SqlRow } from './rowCopy';

/**
 * Everything that belongs to one project, table by table. The keys are the `project.json`
 * format of .emmapcarc files, so they must stay stable; older files may lack the optional lists.
 */
export interface ProjectRows {
  /** Written on export since #30; files from before it lack the field and are version 1. */
  formatVersion?: number;
  project: SqlRow;
  articles: SqlRow[];
  searchHistory: SqlRow[];
  projectDocs: SqlRow[];
  massiveInvs: SqlRow[];
  projCategories: SqlRow[];
  categoryOptions?: SqlRow[];
  articleCategories: SqlRow[];
  categorySelections?: SqlRow[];
  annotations?: SqlRow[];
  highlights?: SqlRow[];
  pendingHighlights?: SqlRow[];
  diaryEntries?: SqlRow[];
  diaryHistory?: SqlRow[];
  questionSets?: SqlRow[];
  investigationResults?: SqlRow[];
  /** Audits by stratified sample (#48); files from before them lack the list. */
  investigationAudits?: SqlRow[];
  /** Screening labels and decisions (#49); files from before them lack the lists. */
  screeningLabels?: SqlRow[];
  screeningDecisions?: SqlRow[];
  screeningSuggestions?: SqlRow[];
  /** PRISMA sources, article origins and same-study links (#50); files from before them lack the lists. */
  prismaSources?: SqlRow[];
  prismaArticleOrigins?: SqlRow[];
  prismaStudyLinks?: SqlRow[];
  /** Read only for a selective export that asks for them (Arca 264); files without them lack the lists. */
  searchMonitors?: SqlRow[];
  searchMonitorSeen?: SqlRow[];
  askConversations?: SqlRow[];
  askMessages?: SqlRow[];
}

const AUDITS_SQL = `SELECT a.* FROM investigation_audits a
  JOIN massive_investigations m ON a.investigation_id = m.id WHERE m.project_id = ?`;
const CATEGORY_OPTIONS_SQL = `SELECT o.* FROM project_category_options o
  JOIN project_categories c ON o.category_id = c.id WHERE c.project_id = ?`;

const MONITORS_SQL = `SELECT m.* FROM search_monitors m
  JOIN search_history h ON m.search_id = h.id WHERE h.project_id = ?`;
const MONITOR_SEEN_SQL = `SELECT s.* FROM search_monitor_seen s
  JOIN search_history h ON s.search_id = h.id WHERE h.project_id = ?`;
// Only the conversations about this project alone: one that also read others would take their contents along.
const OWN_CONVERSATIONS = `SELECT conversation_id FROM ask_conversation_projects GROUP BY conversation_id
  HAVING COUNT(*) = 1 AND MAX(project_id) = ?`;

/**
 * What an export only takes when asked for: the search monitors and the conversations of "Perguntar aos projetos".
 *
 * @example const rows = { ...readProjectRows(db, 3)!, ...readOptionalRows(db, 3) };
 */
export function readOptionalRows(db: Database.Database, projectId: number) {
  const all = (sql: string) => db.prepare(sql).all(projectId) as SqlRow[];
  return {
    searchMonitors: all(MONITORS_SQL),
    searchMonitorSeen: all(MONITOR_SEEN_SQL),
    askConversations: all(`SELECT * FROM ask_conversations WHERE id IN (${OWN_CONVERSATIONS})`),
    askMessages: all(`SELECT * FROM ask_messages WHERE conversation_id IN (${OWN_CONVERSATIONS}) ORDER BY id`),
  };
}

/**
 * Reads a project and all of its rows. `includeGlobalQuestionSets` also takes the question sets that
 * belong to no project, so a shared .emmapcarc carries the sets it was built with.
 *
 * Usage:
 *   const rows = readProjectRows(db, projectId, { includeGlobalQuestionSets: true });
 */
export function readProjectRows(
  db: Database.Database,
  projectId: number,
  options: { includeGlobalQuestionSets?: boolean } = {},
): ProjectRows | null {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as SqlRow | undefined;
  if (!project) return null;
  const byProject = (table: string) => rowsOfProject(db, table, projectId);
  const byArticle = (table: string) => rowsOfProject(db, table, projectId, 'article');
  const questionSetsSql = options.includeGlobalQuestionSets
    ? 'SELECT * FROM question_sets WHERE project_id = ? OR project_id IS NULL'
    : 'SELECT * FROM question_sets WHERE project_id = ?';
  return {
    project,
    articles: byProject('articles'),
    searchHistory: byProject('search_history'),
    projectDocs: byProject('project_documents'),
    massiveInvs: byProject('massive_investigations'),
    projCategories: byProject('project_categories'),
    categoryOptions: db.prepare(CATEGORY_OPTIONS_SQL).all(projectId) as SqlRow[],
    articleCategories: byArticle('article_categories'),
    categorySelections: byArticle('article_category_selections'),
    annotations: byArticle('annotations'),
    highlights: byArticle('highlights'),
    pendingHighlights: byArticle('pending_highlights'),
    diaryEntries: byProject('project_diary'),
    diaryHistory: byProject('project_diary_history'),
    questionSets: db.prepare(questionSetsSql).all(projectId) as SqlRow[],
    investigationResults: byArticle('investigation_results'),
    investigationAudits: db.prepare(AUDITS_SQL).all(projectId) as SqlRow[],
    screeningLabels: byProject('screening_labels'),
    screeningDecisions: byArticle('screening_decisions'),
    screeningSuggestions: byArticle('screening_suggestions'),
    prismaSources: byProject('prisma_sources'),
    prismaArticleOrigins: byArticle('prisma_article_origins'),
    prismaStudyLinks: byArticle('prisma_study_links'),
  };
}
