import type {
  Annotation,
  Article,
  ArticleCategory,
  DiaryEntry,
  Highlight,
  Project,
  ProjectCategory,
  ProjectDocument,
} from '../../../src/types';

/**
 * The changes a phone may make in its own library; the computer decides on them at the next sync.
 */
export interface ProjectWriter {
  /**
   * `expected` is what the page said when it was last seen here ('' for a page that did not exist).
   * @throws an error `isDiaryConflict` recognizes, when the page says something else by now; nothing is written
   */
  saveDiaryEntry(projectId: number, date: string, content: string, expected?: string): Promise<void>;
  addQuickLink(projectId: number, title: string, url: string): Promise<void>;
  markDocumentOpened(documentId: number): Promise<void>;
  /**
   * `value` is the text of a text category, or the chosen option ids joined by commas; null clears it.
   * Absent where categories only come from the computer (docs/sincronizacao-celular.md); the screens then show them
   * as text.
   */
  setArticleCategory?(articleId: number, categoryId: number, value: string | null): Promise<void>;
  createProject(name: string): Promise<number>;
  addArticle(projectId: number, input: NewArticleInput): Promise<number>;
  addHighlight(articleId: number, input: NewHighlightInput): Promise<void>;
}

export interface NewArticleInput {
  title: string;
  authors?: string;
  year?: number;
  doi?: string;
}

/** A passage marked on a PDF page. `positionData` is the object the desktop's reader stores for a highlight. */
export interface NewHighlightInput {
  color: string;
  positionData: unknown;
  contentText: string;
  /** The note linked to the highlight; empty for none. */
  comment?: string;
}

/** What the phone adds to a project: where it came from, and how many of its changes await the computer. */
export interface ProjectStanding {
  origin: 'synced' | 'own';
  pendingChanges: number;
}

/** What a project's card counts. */
export interface ProjectCounts {
  articles: number;
  offlinePdfs: number;
  highlights: number;
}

/**
 * What the phone's screens read: its own library (LocalProjectReader), or a fake in their tests.
 *
 * Usage:
 *   const projects = await reader.listProjects();
 *   const pdf = await reader.readPdf(articleId); // null when the article has no PDF here
 */
export interface ProjectReader {
  /** Tells this library from the one before an unpairing: unsaved drafts are kept per library. */
  readonly libraryId: string;
  readonly writer: ProjectWriter;
  listProjects(): Promise<Project[]>;
  /** Where a project came from and its waiting changes. */
  standingOf(projectId: number): ProjectStanding;
  listArticles(projectId: number): Promise<Article[]>;
  /** The articles of a project whose PDF is kept on the phone. */
  offlineArticleIds(projectId: number): Promise<Set<number>>;
  getArticle(articleId: number): Promise<Article | null>;
  listHighlights(articleId: number): Promise<Highlight[]>;
  listAnnotations(articleId: number): Promise<Annotation[]>;
  readPdf(articleId: number): Promise<Uint8Array | null>;
  /** Bytes of the PDF kept on the phone, or null when there is none. */
  pdfSize(articleId: number): Promise<number | null>;
  listDiary(projectId: number): Promise<DiaryEntry[]>;
  /** Dates whose diary page was written here and still waits for the computer. */
  pendingDiaryDates(projectId: number): string[];
  listDocuments(projectId: number): Promise<ProjectDocument[]>;
  listCategories(projectId: number): Promise<ProjectCategory[]>;
  listArticleCategories(articleId: number): Promise<ArticleCategory[]>;
}
