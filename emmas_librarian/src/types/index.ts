import type { SearchLimits } from '../utils/searchLimits';
export type AISkill = 'metadata' | 'summary' | 'extraction' | 'embeddings' | 'screening';
export type AIProvider = 'openai' | 'gemini' | 'anthropic' | 'ollama' | 'ollama_cloud' | 'llama_cpp' | 'local';

export interface AIModelConfig {
  id: number;
  skill: AISkill;
  provider: AIProvider;
  model_name: string;
  updated_at: string;
}

export type VenueCategory = 'conference' | 'journal' | 'workshop' | 'symposium' | 'other';
export type MilestoneFieldType = 'single' | 'range';
export type MilestoneStatus = 'pending' | 'completed';

export interface ScientificMilestone {
  id?: number;
  venue_id?: number;
  label: string;
  field_type: MilestoneFieldType;
  target_date: string;
  end_date?: string;
  has_time: boolean;
  target_time?: string;
  status: MilestoneStatus;
}

export interface ScientificVenue {
  id: number;
  title: string;
  acronym?: string;
  category: VenueCategory;
  url?: string;
  color?: string;
  created_at?: string;
  milestones: ScientificMilestone[];
}

export interface Project {
  id: number;
  name: string;
  created_at: string;
  last_executed_at?: string;
  /** When the project was last opened (ISO), so the home lists the ones with recent activity first. */
  last_opened_at?: string | null;
  stats?: ProjectStats;
  /** How far the screening of a project that had one went; absent for projects that never opened the review. */
  screening?: ScreeningSummary;
}

/** The progress of a project's screening by title and abstract, for its card on the home screen. */
export interface ScreeningSummary {
  /** Articles with a decision at title and abstract. */
  decided: number;
}

export interface Article {
  id: number;
  project_id: number;
  doi?: string;
  title: string;
  authors?: string;
  year?: number;
  abstract?: string;
  author_keywords?: string;
  index_keywords?: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  affiliations?: string;
  references_list?: string;
  document_type?: string;
  publisher?: string;
  is_oa?: number;
  issn?: string;
  citation_count?: number;
  source_query?: string;
  source_databases?: string;
  csl_json?: unknown;
  local_file_path?: string;
  url?: string;
  accessed?: string;
  status: 'new' | 'read' | 'archived';
  archive_note?: string;
  search_id?: number;
  ai_summary?: string;
  created_at?: string;
}

export interface ProjectDocument {
  id: number;
  project_id: number;
  title: string;
  url?: string;
  local_file_path?: string;
  created_at: string;
  position?: number;
  category?: string;
  /** Set each time the link is opened; null until then. */
  last_opened_at?: string | null;
}

export interface DiaryEntry {
  id: number;
  project_id: number;
  entry_date: string;
  content: string;
}

export interface Annotation {
  id: number;
  article_id: number;
  content_markdown: string;
  created_at: string;
}

export interface Highlight {
  content_text?: string | null; // NULL in the database when the highlight has no extracted text
  id: string; // The UI uses string id for highlight
  article_id: number;
  color: string;
  position_data: unknown; // Coordinate data for the highlighter
  annotation_id?: number | null;
  comment?: string; // Content of the linked annotation
}

export type QueryField = 'all' | 'title' | 'abstract' | 'authors';
export type QueryOperator = 'contains' | 'exact' | 'not_contains';
export type QuerySort = 'relevance' | 'citations' | 'date';

export interface QueryRuleNode {
  type: 'rule';
  field: QueryField;
  operator: QueryOperator;
  value: string;
}

export interface QueryGroupNode {
  type: 'group';
  logicalOperator: 'AND' | 'OR';
  children: QueryASTNode[];
}

export type QueryASTNode = QueryRuleNode | QueryGroupNode;

export interface QueryTranslationResult {
  query: string;
  isValid: boolean;
  error?: string;
  warning?: string;
}

export interface DatabaseTranslationMap {
  [dbId: string]: QueryTranslationResult;
}

export enum IpcChannel {
  PROJECTS_GET_ALL = 'projects:getAll',
  PROJECTS_CREATE = 'projects:create',
  PROJECTS_GET_ONE = 'projects:getOne',
  PROJECTS_UPDATE = 'projects:update',
  PROJECTS_DELETE = 'projects:delete',
  PROJECTS_GET_SEARCH_HISTORY = 'projects:getSearchHistory',
  PROJECTS_GET_WRITING_PAD = 'projects:getWritingPad',
  PROJECTS_UPDATE_WRITING_PAD = 'projects:updateWritingPad',
  PROJECTS_GET_NAV_COUNTS = 'projects:getNavCounts',
  PROJECTS_MARK_OPENED = 'projects:markOpened',
  PROJECTS_GET_SCREENING_SUMMARIES = 'projects:getScreeningSummaries',
  PROJECTS_GET_ABOUT = 'projects:getAbout',
  PROJECTS_UPDATE_ABOUT = 'projects:updateAbout',
  SEARCH_PREVIEW = 'search:preview',
  SEARCH_SAVE_PREVIEW = 'search:savePreview',
  SEARCH_MONITORS_LIST = 'searchMonitor:list',
  SEARCH_MONITOR_SET = 'searchMonitor:set',
  SEARCH_MONITOR_OVERVIEW = 'searchMonitor:overview',
  SEARCH_MONITOR_CHECK = 'searchMonitor:check',
  SEARCH_MONITOR_REVIEW = 'searchMonitor:review',
  SEARCH_MONITOR_DISMISS = 'searchMonitor:dismiss',
  SEARCH_PEEK_CITATIONS = 'search:peekCitations',
  SEARCH_PREVIEW_CITATIONS = 'search:previewCitations',
  SEARCH_DISCARD_PREVIEW = 'search:discardPreview',
  SEARCH_TRANSLATE_QUERY = 'search:translateQuery',
  SEARCH_REVERT = 'search:revert',
  ARTICLES_GET_BY_PROJECT = 'articles:getByProject',
  ARTICLES_GET_ONE = 'articles:getOne',
  ARTICLES_UPDATE_STATUS = 'articles:updateStatus',
  ARTICLES_UPDATE_STATUS_MANY = 'articles:updateStatusMany',
  HIGHLIGHTS_GET = 'highlights:get',
  HIGHLIGHTS_CREATE = 'highlights:create',
  HIGHLIGHTS_DELETE = 'highlights:delete',
  ANNOTATIONS_GET = 'annotations:get',
  ANNOTATIONS_CREATE = 'annotations:create',
  ANNOTATIONS_UPDATE = 'annotations:update',
  ANNOTATIONS_DELETE = 'annotations:delete',
  PDF_UPLOAD = 'pdf:upload',
  PDF_GET = 'pdf:get',
  PDF_UNLINK = 'pdf:unlink',
  PDF_FETCH_OPEN_ACCESS = 'pdf:fetchOpenAccess',
  ARTICLES_CREATE_MANUAL = 'articles:createManual',
  EXPORT_CSV = 'export:csv',
  EXPORT_BIBLIOSHINY = 'export:biblioshiny',
  EXPORT_XLSX = 'export:xlsx',
  EXPORT_SEARCH_REPORT = 'export:search-report',
  DIALOG_OPEN_FILE = 'dialog:openFile',
  DIALOG_SAVE_FILE = 'dialog:saveFile',
  DIALOG_SAVE_PDF = 'dialog:savePdf',
  DIALOG_OPEN_MULTIPLE_FILES = 'dialog:openMultipleFiles',
  ARTICLES_CREATE_FROM_PDFS = 'articles:createFromPdfs',
  ARTICLES_UPDATE_METADATA = 'articles:updateMetadata',
  SETTINGS_GET = 'settings:get',
  SETTINGS_SET = 'settings:set',
  DIARY_GET_ALL = 'diary:getAll',
  DIARY_GET_ONE = 'diary:getOne',
  DIARY_SAVE = 'diary:save',
  DIARY_APPEND_AGENT_RECORD = 'diary:appendAgentRecord',
  DIARY_DELETE = 'diary:delete',
  APP_GET_VERSION = 'app:getVersion',
  AI_GENERATE_SUMMARY = 'ai:generateSummary',
  AI_MASSIVE_EXTRACTION = 'ai:massiveExtraction',
  AI_EXTRACT_METADATA = 'ai:extractMetadata',
  AI_CANCEL = 'ai:cancel',
  ASK_CONVERSATIONS_LIST = 'ask:conversationsList',
  ASK_CONVERSATION_GET = 'ask:conversationGet',
  ASK_CONVERSATION_DELETE = 'ask:conversationDelete',
  ASK_SEND = 'ask:send',
  ASK_COVERAGE = 'ask:coverage',
  ASK_INDEX_MISSING = 'ask:indexMissing',
  SCREENING_CRITERIA_GET = 'screening:criteriaGet',
  SCREENING_CRITERIA_SAVE = 'screening:criteriaSave',
  SCREENING_SUGGESTIONS_LIST = 'screening:suggestionsList',
  SCREENING_SUGGEST = 'screening:suggest',
  SCREENING_ENGINE = 'screening:engine',
  SCREENING_ORDER_GET = 'screening:orderGet',
  SCREENING_ORDER_SET = 'screening:orderSet',
  SCREENING_VECTORS_PLAN = 'screening:vectorsPlan',
  SCREENING_VECTORS_GENERATE = 'screening:vectorsGenerate',
  SCREENING_RANK = 'screening:rank',
  SCREENING_SIMULATE = 'screening:simulate',
  SCREENING_EVALUATE_CLASSIFIER = 'screening:evaluateClassifier',
  ASK_INDEX_PLAN = 'ask:indexPlan',
  ASK_INDEX_PROGRESS = 'ask:indexProgress',
  AI_MODEL_CONFIG_GET_ALL = 'aiModelConfig:getAll',
  AI_MODEL_CONFIG_UPDATE = 'aiModelConfig:update',
  AI_MODEL_CONFIG_RESTORE = 'aiModelConfig:restore',
  PENDING_HIGHLIGHTS_GET = 'pendingHighlights:get',
  PENDING_HIGHLIGHTS_DELETE = 'pendingHighlights:delete',
  PROJECT_DOCUMENTS_GET = 'projectDocuments:get',
  PROJECT_DOCUMENTS_CREATE = 'projectDocuments:create',
  PROJECT_DOCUMENTS_UPDATE = 'projectDocuments:update',
  PROJECT_DOCUMENTS_REORDER = 'projectDocuments:reorder',
  PROJECT_DOCUMENTS_DELETE = 'projectDocuments:delete',
  PROJECT_DOCUMENTS_MARK_OPENED = 'projectDocuments:markOpened',
  PROJECT_DOCUMENT_OPEN_EXTERNAL = 'projectDocument:openExternal',
  MASSIVE_INVESTIGATIONS_GET = 'massiveInvestigations:get',
  MASSIVE_INVESTIGATIONS_SAVE = 'massiveInvestigations:save',
  CATEGORIES_GET_PROJECT = 'categories:getProject',
  CATEGORIES_CREATE_PROJECT = 'categories:createProject',
  CATEGORIES_UPDATE_PROJECT = 'categories:updateProject',
  CATEGORIES_DELETE_PROJECT = 'categories:deleteProject',
  CATEGORIES_REORDER_PROJECT = 'categories:reorderProject',
  CATEGORIES_GET_ARTICLE = 'categories:getArticle',
  CATEGORIES_SET_ARTICLE = 'categories:setArticle',
  CATEGORIES_GET_ALL_PROJECT_ARTICLE = 'categories:getAllProjectArticle',
  CATEGORIES_APPLY_SET = 'categories:applySet',
  CATEGORIES_READ_SET_FILE = 'categories:readSetFile',
  SYNC_EXPORT_PROJECT = 'sync:exportProject',
  SYNC_IMPORT_PROJECT = 'sync:importProject',
  TRASH_GET_ITEMS = 'trash:getItems',
  TRASH_RESTORE_ITEM = 'trash:restoreItem',
  TRASH_PERMANENT_DELETE = 'trash:permanentDelete',
  TRASH_EMPTY = 'trash:empty',
  DIARY_GET_HISTORY = 'diary:getHistory',
  DIARY_RESTORE_VERSION = 'diary:restoreVersion',
  BACKUP_EXPORT = 'backup:export',
  BACKUP_RESTORE_OVERRIDE = 'backup:restoreOverride',
  BACKUP_RESTORE_MERGE = 'backup:restoreMerge',
  BACKUP_LIST_AUTO = 'backup:listAuto',
  BACKUP_RESTORE_AUTO = 'backup:restoreAuto',
  QUESTION_SETS_LIST = 'questionSets:list',
  QUESTION_SETS_GET = 'questionSets:get',
  QUESTION_SETS_CREATE = 'questionSets:create',
  QUESTION_SETS_UPDATE = 'questionSets:update',
  QUESTION_SETS_DELETE = 'questionSets:delete',
  QUESTION_SETS_DUPLICATE = 'questionSets:duplicate',
  INVESTIGATION_RESULTS_SAVE = 'investigationResults:save',
  INVESTIGATION_RESULTS_GET = 'investigationResults:get',
  INVESTIGATION_RESULTS_GET_BY_ARTICLE = 'investigationResults:getByArticle',
  INVESTIGATION_RESULT_REVIEW = 'investigationResults:review',
  INVESTIGATION_AUDIT_GET = 'investigationAudits:get',
  INVESTIGATION_AUDIT_SAVE = 'investigationAudits:save',
  INVESTIGATION_AUDITS_BY_PROJECT = 'investigationAudits:byProject',
  SCREENING_LABELS_LIST = 'screening:labels',
  SCREENING_LABEL_CREATE = 'screening:labelCreate',
  SCREENING_LABEL_RENAME = 'screening:labelRename',
  SCREENING_LABEL_MOVE = 'screening:labelMove',
  SCREENING_LABEL_DELETE = 'screening:labelDelete',
  SCREENING_PRESET_APPLY = 'screening:presetApply',
  SCREENING_DECISIONS_LIST = 'screening:decisions',
  SCREENING_DECIDE = 'screening:decide',
  SCREENING_UNDECIDE = 'screening:undecide',
  PRISMA_RECORDS_GET = 'prisma:recordsGet',
  PRISMA_SOURCE_SAVE = 'prisma:sourceSave',
  PRISMA_ORIGINS_SET = 'prisma:originsSet',
  PRISMA_STUDY_LINK = 'prisma:studyLink',
  PRISMA_STUDY_UNLINK = 'prisma:studyUnlink',
  EXPORT_PRISMA = 'export:prisma',
  PDF_LIBRARY_LIST = 'pdfLibrary:list',
  PDF_LIBRARY_DELETE = 'pdfLibrary:delete',
  PDF_LIBRARY_LINK = 'pdfLibrary:link',
  PDF_LIBRARY_UPLOAD = 'pdfLibrary:upload',
  ARTICLES_IMPORT_FROM_PROJECT = 'articles:importFromProject',
  SCIENTIFIC_VENUES_GET_ALL = 'scientificVenues:getAll',
  SCIENTIFIC_VENUE_CREATE = 'scientificVenue:create',
  SCIENTIFIC_VENUE_UPDATE = 'scientificVenue:update',
  SCIENTIFIC_VENUE_DELETE = 'scientificVenue:delete',
  SCIENTIFIC_MILESTONE_TOGGLE_STATUS = 'scientificMilestone:toggleStatus',
  UPDATE_CHECK = 'update:check',
  UPDATE_DOWNLOAD = 'update:download',
  UPDATE_INSTALL = 'update:install',
  UPDATE_GET_STATUS = 'update:getStatus',
  UPDATE_RESTORE_SNAPSHOT = 'update:restoreSnapshot',
  // Access from a phone over the local network (#32): the desktop's own controls for it.
  REMOTE_ACCESS_GET_STATUS = 'remoteAccess:getStatus',
  REMOTE_ACCESS_SET_ENABLED = 'remoteAccess:setEnabled',
  REMOTE_ACCESS_START_PAIRING = 'remoteAccess:startPairing',
  REMOTE_ACCESS_CANCEL_PAIRING = 'remoteAccess:cancelPairing',
  REMOTE_ACCESS_REVOKE_DEVICE = 'remoteAccess:revokeDevice',
  REMOTE_ACCESS_START_SYNC_PAIRING = 'remoteAccess:startSyncPairing',
  REMOTE_ACCESS_REVOKE_SYNC_DEVICE = 'remoteAccess:revokeSyncDevice',
  REMOTE_ACCESS_LIST_PHONE_CHANGES = 'remoteAccess:listPhoneChanges',
  REMOTE_ACCESS_APPLY_PHONE_CHANGES = 'remoteAccess:applyPhoneChanges',
  REMOTE_ACCESS_REJECT_PHONE_CHANGES = 'remoteAccess:rejectPhoneChanges',
}

export interface CategoryOption {
  id?: number;
  name: string;
}

/** What a category's options may be when saved: the relational list, or the legacy comma-separated text. */
export type CategoryOptionsInput = CategoryOption[] | string | null;

export interface ProjectCategory {
  id: number;
  project_id: number;
  name: string;
  type: string; // e.g. 'text', 'boolean', 'enum', 'multiselect'
  options?: string; // Legacy comma-separated options
  parsedOptions?: CategoryOption[]; // Relational array of options
}

export interface ArticleCategory {
  /** Present when the values are listed for a whole project (one row per article and category). */
  article_id?: number;
  category_id: number;
  name: string;
  type: string;
  value?: string;
  option_ids?: number[];
  option_names?: string[];
}

export interface PendingHighlight {
  id: number;
  article_id: number;
  quote: string;
  context_before: string | null;
  context_after: string | null;
  comment: string | null;
  created_at: string;
}

export interface MassiveInvestigation {
  id: number;
  project_id: number;
  questions: string; // JSON string array
  articles_ids: string; // JSON string array
  created_at: string;
}

/** A stored investigation as the screens read it; every extra field is optional in rows from older versions. */
export interface InvestigationHistoryRecord {
  id: number;
  created_at: string;
  status?: string;
  model_used?: string;
  questions?: string; // JSON string
  articles_ids?: string; // JSON string
}

export interface QuestionSet {
  id: number;
  project_id: number | null;
  name: string;
  description: string | null;
  questions: string; // JSON string array
  created_at: string;
  updated_at: string;
}

export interface InvestigationResult {
  id: number;
  investigation_id: number;
  article_id: number;
  question: string;
  answer: string | null;
  quote: string | null;
  status: 'success' | 'error' | 'skipped';
  error_message: string | null;
  created_at: string;
  /** Human review of the AI answer (#47); every answer starts pending. */
  review_status: ReviewStatus;
  /** The person's own answer, only when review_status is 'edited'. */
  reviewed_answer: string | null;
  reviewed_at: string | null;
}

export type ReviewStatus = 'pending' | 'accepted' | 'edited' | 'rejected';

/** A review decision sent from the screen: `answer` is required for 'edited' and ignored otherwise. */
export interface ResultReview {
  status: ReviewStatus;
  answer?: string;
}

/** The stored draw of an investigation audit (#48); the sample itself is drawn again from these values. */
export interface InvestigationAudit {
  id: number;
  investigation_id: number;
  seed: number;
  sample_percent: number;
  min_per_question: number;
  created_at: string;
}

/**
 * What a screening label means (#49), whatever its name: include and maybe keep the article in the review,
 * exclude archives it with the label as reason, removed archives it as removed before screening (duplicates).
 */
export type ScreeningKind = 'include' | 'maybe' | 'exclude' | 'removed';

/** Screening stage: title and abstract first, then full text (PRISMA 2020). */
export type ScreeningStage = 'title' | 'full';

/** A project's screening label. */
export interface ScreeningLabel {
  id: number;
  project_id: number;
  name: string;
  kind: ScreeningKind;
  position: number;
  preset_key: string | null;
  created_at: string;
}

/** The current decision on an article at one stage. */
export interface ScreeningDecision {
  id: number;
  article_id: number;
  label_id: number;
  stage: ScreeningStage;
  note: string | null;
  status_before: string | null;
  decided_at: string;
}

/** The PRISMA 2020 "other methods" an article from outside the searches was found by (#50). */
export type PrismaSourceMethod = 'citations' | 'websites' | 'organisations' | 'app_projects' | 'other';

/** A source a person consulted outside the app's searches: a website, a reference list, another project. */
export interface PrismaSource {
  id: number;
  project_id: number;
  name: string;
  method: PrismaSourceMethod;
  url: string | null;
  /** YYYY-MM-DD, the day it was consulted (PRISMA item 6). */
  consulted_on: string | null;
}

/** A source as typed in the review page; without id it is new. */
export interface PrismaSourceInput {
  id?: number;
  name: string;
  method: PrismaSourceMethod;
  url?: string | null;
  consulted_on?: string | null;
}

/** Where one article from outside the searches came from. */
export interface PrismaArticleOrigin {
  article_id: number;
  source_id: number;
}

/** One publication marked as of the same study as another; the study is named by its first article. */
export interface PrismaStudyLink {
  article_id: number;
  study_article_id: number;
}

/** What the person told the app about a project's PRISMA diagram: sources, origins and studies. */
export interface PrismaRecords {
  sources: PrismaSource[];
  origins: PrismaArticleOrigin[];
  studyLinks: PrismaStudyLink[];
}

/** File type of the PRISMA diagram export; the data tables always go with it as CSV. */
export type PrismaImageFormat = 'svg' | 'png';

/** The CSV tables saved beside the exported diagram: its numbers, and the excluded reports (item 16b). */
export interface PrismaExportTables {
  data: string;
  excluded: string;
}

/** A new label as typed in the labels window. */
export interface ScreeningLabelInput {
  name: string;
  kind: ScreeningKind;
}

export type TabId = 'overview' | 'articles' | 'ai' | 'history' | 'diaries';

export interface TrashItem {
  id: number;
  title?: string;
  content?: string;
  name?: string;
  type: 'project' | 'article' | 'annotation';
  deleted_at: string;
}

/**
 * What one base did in a search, as the history records it: results received (`count`), the limit asked
 * (`requested`), how many the base had for the query (`available`, when it says), requests made, and why it
 * failed (`error`) or stopped early (`warning`). Searches made before pagination only have count/error.
 */
export interface SearchBaseOutcome {
  count: number;
  requested?: number;
  available?: number;
  requests?: number;
  error?: string;
  warning?: string;
}

export type SearchBreakdown = Record<string, SearchBaseOutcome>;

/** A search the person chose to monitor (#52), with what its last check found. */
export interface SearchMonitor {
  search_id: number;
  interval_days: number;
  last_checked_at: string | null;
  pending_count: number;
  /** Bases the last check could not ask: they failed, or their key is gone. */
  failed_bases: string[];
  project_id: number;
  project_name: string;
  unified_query: string;
}

/** A line of the dashboard about a monitored search. */
export interface MonitorNotice {
  searchId: number;
  projectId: number;
  projectName: string;
  query: string;
  newCount: number;
  failedBases: string[];
  checkedAt: string | null;
}

export interface MonitorOverview {
  /** How many searches are due for a check. */
  dueCount: number;
  notices: MonitorNotice[];
}

/** An article to explore the citations of (#51), and how to find it on OpenAlex. */
export interface CitationSeed {
  articleId: number;
  title: string;
  openAlexId?: string;
  doi?: string;
}

/** What an article has to offer, read before anything is downloaded. */
export interface CitationSeedCount {
  articleId: number;
  title: string;
  /** False when OpenAlex does not know the article. */
  found: boolean;
  references: number;
  citedBy: number;
}

export type CitationDirection = 'references' | 'citedBy';

export interface CitationRequest {
  seeds: CitationSeed[];
  directions: CitationDirection[];
  /** The most works one run downloads. */
  limit: number;
}

/** File type of the search strategy report (#45). */
export type SearchReportFormat = 'xlsx' | 'md';

/**
 * What happened when the app looked for an open access PDF of one article: downloaded (and from where),
 * blocked (open copies exist but none handed over a PDF: open the pages in the browser), no open copy,
 * no DOI to look it up, already had a PDF, or failed (network or OpenAlex error).
 */
export type OpenAccessOutcome =
  | { status: 'downloaded'; source: string }
  | { status: 'blocked'; landingPages: string[] }
  | { status: 'not-open' }
  | { status: 'no-doi' }
  | { status: 'already' }
  | { status: 'failed'; error: string };

/** Metadata of a search result beyond the list columns, for the details dialog. */
export type SearchPreviewDetails = Pick<
  Article,
  | 'abstract'
  | 'author_keywords'
  | 'index_keywords'
  | 'journal'
  | 'volume'
  | 'issue'
  | 'pages'
  | 'affiliations'
  | 'references_list'
  | 'document_type'
  | 'publisher'
  | 'is_oa'
  | 'issn'
  | 'citation_count'
>;

/** One result of a search the user has not saved yet (what the review list shows). */
export interface SearchPreviewItem {
  title: string;
  authors?: string;
  year?: number;
  doi?: string;
  sourceDatabases: string[];
  alreadyInProject: boolean;
  details: SearchPreviewDetails;
}

/** Results held in the main process until the user saves or discards them. */
export interface SearchPreview {
  previewId: string;
  breakdown: SearchBreakdown;
  results: SearchPreviewItem[];
}

export interface SavedSearchSummary {
  savedCount: number;
  breakdown: SearchBreakdown;
}

export interface SearchHistoryItem {
  id: number;
  unified_query: string;
  translated_queries: string;
  total_results: number;
  results_breakdown: string;
  created_at: string;
  sort_by?: string;
  /** The common limit; per-base adjustments are in query_state.limits and each base's `requested`. */
  limit_val?: number;
  /** JSON of SearchQueryState; null for searches made before it was stored, imports and manual additions. */
  query_state?: string | null;
  /** Distinct results across the bases before saving (null before it was recorded). */
  unique_results?: number | null;
}

/** What the search page needs to rebuild a past search in the query builder. */
export interface SearchQueryState {
  ast: QueryASTNode;
  selectedDbs: string[];
  customQueries: Record<string, string>;
  /** Only works published on or after this date (YYYY-MM-DD); missing when the search has no such filter (#52). */
  publishedSince?: string;
  /** Common limit and per-base adjustments; missing in searches saved before pagination. */
  limits?: SearchLimits;
}

export interface SearchHistoryRecord {
  query: string;
  count: number;
  error?: string;
  timestamp: string;
}

export interface AIExtractionResult {
  article: Article;
  result: Record<string, unknown>;
}

/** What the project sidebar counts next to its items (redesign, board 150). */
export interface ProjectNavCounts {
  articles: number;
  categories: number;
  searches: number;
  investigations: number;
}

export interface ProjectStats {
  active: number;
  read: number;
  archived: number;
  total: number;
  withPdf: number;
  diaryDates: string[];
}
export interface RAGExtractionResult {
  question: string;
  synthesizedAnswer: string;
  confidenceScore: number;
  evidences: Array<{
    text: string;
    page: number;
    bbox: { x: number; y: number; w: number; h: number } | null;
    reasoning: string;
    score?: number;
  }>;
}

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateInfoPayload {
  version: string;
  releaseDate?: string;
  releaseNotes?: string;
}

export interface DownloadProgressPayload {
  percent: number;
  bytesPerSecond: number;
  transferred: number;
  total: number;
}

export interface UpdateStateRecord {
  status: 'idle' | 'pending_verification' | 'verified' | 'failed' | 'not_applied';
  fromVersion?: string;
  targetVersion?: string;
  snapshotPath?: string;
  timestamp?: number;
  /** When the installer was started (right before the app quit for it); a reopen soon after is the #22 case. */
  installStartedAt?: number;
  error?: string;
  /** The updated version has not shown a working window yet, so the next start must keep watching for one (#21). */
  windowPending?: boolean;
  rolledBack?: boolean;
  /** Copy of the library taken right before a rollback replaced it. */
  preRestoreBackupPath?: string;
}

export interface UpdateStatusResponse {
  status: UpdateCheckStatus;
  updateInfo: UpdateInfoPayload | null;
  downloadProgress: DownloadProgressPayload | null;
  error: string | null;
  state: UpdateStateRecord | null;
}

export * from './ask';
export * from './screeningSuggestion';
export * from './screeningOrder';
export * from './remoteAccess';
