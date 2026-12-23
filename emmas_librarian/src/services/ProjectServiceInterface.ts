/**
 * IProjectService — contract for every project-related IPC operation.
 *
 * WHY: Decouples UI components from the concrete Electron IPC transport so
 * tests can inject a fake implementation without touching window.electronAPI.
 *
 * Usage:
 *   const svc: IProjectService = projectService;   // real
 *   const svc: IProjectService = new FakeService(); // test double
 */
import type { ProjectExportSelection } from '../types/projectExport';
import type { AiScope } from '../utils/aiCancel';
import type { SearchLimits } from '../utils/searchLimits';
import type { CategorySetEntry, CategorySetResult } from '../utils/categoryTemplates';
import type { AuditParams } from '../utils/auditSampling';
import type {
  PendingPhoneChange,
  PhoneChangeDecision,
  RemoteAccessStatus,
  RemotePairingInvite,
  SyncPairingInvite,
} from '../types/remoteAccess';
import type {
  CategoryOption,
  CitationRequest,
  CitationSeed,
  MonitorOverview,
  AskConversation,
  AskConversationSummary,
  AskIndexPlan,
  AskIndexProgress,
  AskIndexResult,
  AskIndexTarget,
  AskQuestionInput,
  ScreeningCriteria,
  ScreeningEngineInfo,
  ScreeningSuggestion,
  ArticleVectorPlan,
  ArticleVectorStep,
  ScreeningRank,
  ScreeningSimulation,
  ProjectIndexCoverage,
  SearchMonitor,
  CitationSeedCount,
  OpenAccessOutcome,
  SearchReportFormat,
} from '../types';
import type {
  SearchPreview,
  SavedSearchSummary,
  Project,
  ProjectNavCounts,
  ScreeningSummary,
  Article,
  Highlight,
  Annotation,
  DiaryEntry,
  PendingHighlight,
  ProjectDocument,
  MassiveInvestigation,
  QuestionSet,
  InvestigationResult,
  ResultReview,
  InvestigationAudit,
  ScreeningDecision,
  ScreeningLabel,
  ScreeningLabelInput,
  ScreeningStage,
  PrismaImageFormat,
  PrismaExportTables,
  PrismaRecords,
  PrismaSourceInput,
  QueryASTNode,
  DatabaseTranslationMap,
  SearchHistoryItem,
  ProjectCategory,
  ArticleCategory,
  AIModelConfig,
  AISkill,
  AIProvider,
  ScientificVenue,
  MilestoneStatus,
  UpdateStatusResponse,
  UpdateInfoPayload,
  DownloadProgressPayload,
} from '../types';

/** Return type for AI-powered metadata extraction. */
export interface ExtractedMetadata {
  authors?: string;
  year?: string;
  title?: string;
  abstract?: string;
  references_list?: string;
  error?: string;
  doi?: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
}

/** Shape of a single auto-backup entry. */
export interface AutoBackupEntry {
  filename: string;
  date: string;
  sizeBytes: number;
}

/** Shape of a search-and-persist result. */
/** Shape of a massive-extraction answer row. */
export interface ExtractionAnswer {
  question: string;
  answer: string;
  quote: string | null;
}

/** Shape of a generated article summary. */
export interface ArticleSummary {
  generalSummary: string;
  sectionSummary: string;
}

export interface QuestionSetInput {
  project_id: number | null;
  name: string;
  description?: string | null;
  questions: string;
}

export interface IProjectService {
  // ── Projects ──────────────────────────────────────────────────────
  getProjects(): Promise<Project[]>;
  createProject(name: string): Promise<Project>;
  getProject(projectId: number): Promise<Project>;
  updateProject(id: number, name: string): Promise<void>;
  getProjectAbout(projectId: number): Promise<string>;
  updateProjectAbout(projectId: number, markdown: string): Promise<void>;
  getProjectNavCounts(projectId: number): Promise<ProjectNavCounts>;
  markProjectOpened(projectId: number): Promise<void>;
  getScreeningSummaries(): Promise<Record<number, ScreeningSummary>>;
  getProjectWritingPad(id: number): Promise<string | null>;
  updateProjectWritingPad(id: number, content: string): Promise<void>;
  deleteProject(id: number): Promise<void>;

  // ── Search ────────────────────────────────────────────────────────
  getSearchHistory(projectId: number): Promise<SearchHistoryItem[]>;
  revertSearch(searchId: number): Promise<void>;
  /** Runs the search without saving; results wait in the main process for save/discard. */
  previewSearch(
    projectId: number,
    queryMap: Record<string, string>,
    limits: SearchLimits,
    sortBy: string,
    unifiedQuery: string,
    queryState?: string,
  ): Promise<SearchPreview>;
  saveSearchPreview(previewId: string): Promise<SavedSearchSummary>;
  /** The monitored searches of a project (#52). */
  getSearchMonitors(projectId: number): Promise<SearchMonitor[]>;
  /** Starts monitoring a search or changes its interval; null stops it. Answers the project's monitors as they now are. */
  setSearchMonitor(projectId: number, searchId: number, intervalDays: number | null): Promise<SearchMonitor[]>;
  /** What the monitored searches have to say now, and how many checks are due. */
  getMonitorOverview(): Promise<MonitorOverview>;
  /** Runs the checks that are due. */
  checkDueMonitors(): Promise<MonitorOverview>;
  /** Opens a monitored search as a preview, to save or discard like a search. */
  reviewMonitor(searchId: number): Promise<SearchPreview>;
  /** Hides a notice until the next check finds something. */
  dismissMonitorNotice(searchId: number): Promise<void>;
  /** How much the articles cite and are cited by, before downloading anything (#51). */
  peekCitations(seeds: CitationSeed[]): Promise<CitationSeedCount[]>;
  /** Snowballing (#51): held as a preview, saved or discarded like a search. */
  previewCitations(projectId: number, request: CitationRequest): Promise<SearchPreview>;
  discardSearchPreview(previewId: string): Promise<void>;
  translateQuery(ast: QueryASTNode): Promise<DatabaseTranslationMap>;

  // ── Articles ──────────────────────────────────────────────────────
  getArticles(projectId: number): Promise<Article[]>;
  getArticle(articleId: number): Promise<Article>;
  updateArticleStatus(articleId: number, status: 'new' | 'read' | 'archived', note?: string): Promise<void>;
  /** Multi-select: one status (and, when archiving, one shared reason) for many articles. Returns how many changed. */
  updateArticlesStatus(articleIds: number[], status: 'new' | 'read' | 'archived', note?: string): Promise<number>;
  updateArticleMetadata(articleId: number, data: Partial<Article>): Promise<void>;
  createManualArticle(projectId: number, data: Partial<Article>, sourceFilePath?: string): Promise<number>;
  createArticlesFromPdfs(projectId: number, filePaths: string[]): Promise<number>;

  // ── Export ─────────────────────────────────────────────────────────
  exportCsv(projectId: number): Promise<string | null>;
  exportXlsx(projectId: number): Promise<string | null>;
  exportBiblioshiny(projectId: number): Promise<string | null>;
  /** Search strategy of the project (#45); null when the save dialog was cancelled. */
  exportSearchReport(projectId: number, format: SearchReportFormat): Promise<string | null>;

  // ── Highlights & Annotations ──────────────────────────────────────
  getHighlights(articleId: number): Promise<Highlight[]>;
  createHighlight(
    articleId: number,
    color: string,
    positionData: unknown,
    contentText: string | null,
    annotationContent?: string,
  ): Promise<{ id: number; annotation_id: number | null }>;
  deleteHighlight(id: number): Promise<void>;
  getAnnotations(articleId: number): Promise<Annotation[]>;
  createAnnotation(articleId: number, content: string): Promise<{ id: number }>;
  updateAnnotation(id: number, content: string): Promise<void>;
  deleteAnnotation(id: number): Promise<void>;

  // ── Settings ──────────────────────────────────────────────────────
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  // ── AI Model Config ───────────────────────────────────────────────
  getAiModelConfigs(): Promise<AIModelConfig[]>;
  updateAiModelConfig(skill: AISkill, provider: AIProvider, modelName: string): Promise<void>;
  restoreAiModelConfigDefaults(): Promise<void>;

  // ── Dialogs & PDF ─────────────────────────────────────────────────
  openPdfDialog(): Promise<string | null>;
  openMultiplePdfsDialog(): Promise<string[]>;
  saveExportedFile(content: string, defaultPath: string): Promise<boolean>;
  /** Asks where to save and prints the HTML document to that PDF file; false when cancelled. */
  saveExportedPdf(html: string, defaultPath: string): Promise<boolean>;
  uploadPdf(articleId: number, filePath: string): Promise<string>;
  unlinkPdf(articleId: number): Promise<void>;
  /** Looks for an open access copy of the article and links it; says what happened. */
  fetchOpenAccessPdf(articleId: number): Promise<OpenAccessOutcome>;
  getPdfBuffer(articleId: number): Promise<ArrayBuffer>;
  getStoredPdfs(): Promise<any[]>;
  deletePdfLibraryRecord(filePath: string): Promise<number[]>;
  linkPdfToArticle(articleId: number, filePath: string): Promise<void>;
  uploadPdfToLibrary(filePath: string): Promise<string>;
  importArticlesFromProject(sourceProjectId: number, destProjectId: number, articleIds: number[]): Promise<number>;

  // ── Project Documents ─────────────────────────────────────────────
  openProjectDocument(url?: string, localFilePath?: string): Promise<void>;
  getProjectDocuments(projectId: number): Promise<ProjectDocument[]>;
  createProjectDocument(
    projectId: number,
    title: string,
    url?: string | null,
    sourceFilePath?: string | null,
    category?: string | null,
  ): Promise<number>;
  updateProjectDocument(
    id: number,
    title: string,
    url?: string | null,
    sourceFilePath?: string | null,
    category?: string | null,
  ): Promise<void>;
  reorderProjectDocuments(projectId: number, orderedIds: number[]): Promise<void>;
  deleteProjectDocument(id: number): Promise<void>;
  markProjectDocumentOpened(id: number): Promise<void>;
  openProjectDocumentExternal(url?: string, filePath?: string): Promise<void>;

  // ── Diary ─────────────────────────────────────────────────────────
  getDiaryEntries(projectId: number): Promise<unknown[]>;
  getDiaryEntry(projectId: number, entryDate: string): Promise<DiaryEntry | null>;
  /** `expected`: the text this page had when it was read (null: it did not exist); another text in the database refuses the write. */
  saveDiaryEntry(projectId: number, entryDate: string, content: string, expected?: string | null): Promise<void>;
  deleteDiaryEntry(projectId: number, entryDate: string): Promise<void>;
  getDiaryEntryHistory(projectId: number, entryDate: string): Promise<unknown[]>;
  restoreDiaryEntryVersion(versionId: number): Promise<void>;

  // ── Trash ─────────────────────────────────────────────────────────
  getTrashItems(): Promise<unknown[]>;
  restoreTrashItem(type: 'project' | 'article' | 'annotation', id: number): Promise<void>;
  deleteTrashItemPermanent(type: 'project' | 'article' | 'annotation', id: number): Promise<void>;
  emptyTrash(): Promise<void>;

  // ── Backups ───────────────────────────────────────────────────────
  exportBackup(): Promise<string | null>;
  restoreBackupOverride(): Promise<boolean>;
  /** How many projects were merged; null when the file dialog was cancelled. */
  restoreBackupMerge(): Promise<number | null>;
  listAutoBackups(): Promise<AutoBackupEntry[]>;
  restoreAutoBackup(filename: string): Promise<boolean>;
  getAppVersion(): Promise<string>;

  // ── Access from a phone over the local network (#32) ──────────────
  getRemoteAccessStatus(): Promise<RemoteAccessStatus>;
  /** Turns the LAN server on or off; a failure to start comes in the status's `error`. */
  setRemoteAccessEnabled(enabled: boolean): Promise<RemoteAccessStatus>;
  /** Opens a one-time pairing code, valid for a few minutes. */
  startRemotePairing(): Promise<RemotePairingInvite>;
  cancelRemotePairing(): Promise<void>;
  revokeRemoteDevice(deviceId: string): Promise<RemoteAccessStatus>;
  /** Opens a one-time offer to pair a phone for encrypted sync (valid for a few minutes). */
  startPhoneSyncPairing(): Promise<SyncPairingInvite>;
  /** Forgets the paired phone: its key stops working at once. */
  revokePhoneSync(): Promise<RemoteAccessStatus>;
  /** What the phone changed that waits for confirmation here (nothing has been applied yet). */
  listPhoneChanges(): Promise<PendingPhoneChange[]>;
  applyPhoneChanges(opIds: string[]): Promise<PhoneChangeDecision[]>;
  /** The phone undoes what is rejected, on its next sync. */
  rejectPhoneChanges(opIds: string[]): Promise<PhoneChangeDecision[]>;

  // ── AI ────────────────────────────────────────────────────────────
  generateSummary(articleId: number): Promise<ArticleSummary>;
  /** The conversations of "Perguntar aos projetos", newest first (#53). */
  getAskConversations(): Promise<AskConversationSummary[]>;
  getAskConversation(conversationId: number): Promise<AskConversation>;
  deleteAskConversation(conversationId: number): Promise<void>;
  /** Answers from the indexed PDFs of the projects and keeps the exchange; returns the whole conversation. */
  sendAskQuestion(input: AskQuestionInput): Promise<AskConversation>;
  /** Stops the AI calls of one kind that are still waiting; they fail with `AI_CANCELLED`. */
  cancelAi(scope: AiScope): Promise<void>;
  /** What a question over these projects can read. */
  getAskCoverage(projectIds: number[]): Promise<ProjectIndexCoverage>;
  /** What indexing would do, before anything is spent or removed. */
  getAskIndexPlan(target: AskIndexTarget): Promise<AskIndexPlan>;
  /** How far the indexing in progress got; null when none runs. */
  getAskIndexProgress(): Promise<AskIndexProgress | null>;
  /** Indexes what a search cannot read yet. Only `replaceIndex`, the person's answer to the plan, may clear the index. */
  indexAskMissing(target: AskIndexTarget, replaceIndex?: boolean): Promise<AskIndexResult>;
  /** The inclusion and exclusion criteria a project wrote (#54). */
  getScreeningCriteria(projectId: number): Promise<ScreeningCriteria>;
  saveScreeningCriteria(projectId: number, criteria: ScreeningCriteria): Promise<void>;
  getScreeningSuggestions(projectId: number): Promise<ScreeningSuggestion[]>;
  /** Asks the engine about one article, unless it already answered with these criteria. Never decides. */
  suggestScreening(articleId: number): Promise<ScreeningSuggestion>;
  getScreeningEngine(): Promise<ScreeningEngineInfo>;
  /** Whether the project orders its screening by predicted relevance (#55). Off until the person turns it on. */
  isScreeningOrderOn(projectId: number): Promise<boolean>;
  setScreeningOrderOn(projectId: number, turnedOn: boolean): Promise<void>;
  /** What generating the vectors of title and abstract would do, before anything is spent. */
  getArticleVectorPlan(projectId: number): Promise<ArticleVectorPlan>;
  /** Generates the next batch of vectors; call until nothing is pending. */
  generateArticleVectors(projectId: number): Promise<ArticleVectorStep>;
  rankScreening(projectId: number): Promise<ScreeningRank>;
  simulateScreening(projectId: number): Promise<ScreeningSimulation>;
  /** Measures the local classifier on what was decided. No provider is called, and nothing shows in the screening. */
  evaluateClassifier(projectId: number): Promise<ScreeningSuggestion[]>;
  massiveExtraction(articleId: number, questions: string[]): Promise<ExtractionAnswer[]>;
  extractMetadata(articleId: number): Promise<ExtractedMetadata>;

  // ── Pending Highlights ────────────────────────────────────────────
  getPendingHighlights(articleId: number): Promise<PendingHighlight[]>;
  deletePendingHighlight(id: number): Promise<void>;

  // ── Massive Investigations ────────────────────────────────────────
  getMassiveInvestigations(projectId: number): Promise<MassiveInvestigation[]>;
  saveMassiveInvestigation(
    projectId: number,
    questions: string[],
    articlesIds: number[],
    modelUsed: string,
    status: string,
  ): Promise<number>;

  // ── Investigation Results ──────────────────────────────────────────
  saveInvestigationResults(
    investigationId: number,
    articleId: number,
    results: Array<{
      question: string;
      answer: string | null;
      quote: string | null;
      status: 'success' | 'error' | 'skipped';
      error_message: string | null;
    }>,
  ): Promise<void>;
  getInvestigationResults(investigationId: number): Promise<InvestigationResult[]>;
  getInvestigationResultsByArticle(investigationId: number, articleId: number): Promise<InvestigationResult[]>;
  /** Records the person's decision on one AI answer (#47) and answers the updated row. */
  reviewInvestigationResult(resultId: number, review: ResultReview): Promise<InvestigationResult>;
  /** The stored draw of an investigation's audit (#48), or null when it was never audited. */
  getInvestigationAudit(investigationId: number): Promise<InvestigationAudit | null>;
  /** Creates or replaces the audit of an investigation. */
  saveInvestigationAudit(investigationId: number, params: AuditParams): Promise<InvestigationAudit>;
  /** Every audit of a project's investigations, for comparing models. */
  getInvestigationAuditsByProject(projectId: number): Promise<InvestigationAudit[]>;

  // ── Systematic review screening (#49) ────────────────────────────
  /** The project's screening labels in order; a project without labels gets the defaults first. */
  getScreeningLabels(projectId: number): Promise<ScreeningLabel[]>;
  createScreeningLabel(projectId: number, input: ScreeningLabelInput): Promise<ScreeningLabel>;
  /** Renames a label; the articles it archived get the new name as their reason. */
  renameScreeningLabel(labelId: number, name: string): Promise<ScreeningLabel>;
  /** Swaps a label with its neighbour of the same kind. */
  moveScreeningLabel(labelId: number, step: -1 | 1): Promise<void>;
  /** Deletes a label, moving its decisions to `moveTo` (same kind) or taking them back when null. */
  deleteScreeningLabel(labelId: number, moveTo: number | null): Promise<void>;
  /** Creates the preset's labels the project lacks and answers the whole list. */
  applyScreeningPreset(projectId: number, presetKey: string): Promise<ScreeningLabel[]>;
  getScreeningDecisions(projectId: number): Promise<ScreeningDecision[]>;
  /** Puts a label on articles at a stage; exclusions archive them in the project. */
  decideScreening(articleIds: number[], labelId: number, stage: ScreeningStage, note?: string | null): Promise<number>;
  /** Takes back the decision at a stage; articles only the triage archived come back. */
  undecideScreening(articleIds: number[], stage: ScreeningStage): Promise<number>;

  // ── PRISMA diagram (#50) ─────────────────────────────────────────
  /** Sources, article origins and same-study links of the project. Every change below answers them anew. */
  getPrismaRecords(projectId: number): Promise<PrismaRecords>;
  /** Creates a consulted source, or updates it when the input has an id. */
  savePrismaSource(projectId: number, input: PrismaSourceInput): Promise<PrismaRecords>;
  /** Says which source the articles came from; null forgets it. */
  setPrismaOrigins(projectId: number, articleIds: number[], sourceId: number | null): Promise<PrismaRecords>;
  /** Marks two publications as of the same study. */
  linkSameStudy(projectId: number, articleId: number, otherId: number): Promise<PrismaRecords>;
  /** Undoes a study named by its first article. */
  unlinkStudy(projectId: number, studyArticleId: number): Promise<PrismaRecords>;
  /** Saves the diagram (SVG text or PNG as base64) and its two CSV tables beside it; answers the image path, or null if cancelled. */
  exportPrismaDiagram(
    projectId: number,
    format: PrismaImageFormat,
    image: string,
    tables: PrismaExportTables,
  ): Promise<string | null>;

  // ── Categories ────────────────────────────────────────────────────
  getProjectCategories(projectId: number): Promise<ProjectCategory[]>;
  /** Adds a template's or an imported set's categories (#46); names the project already has are skipped. */
  applyCategorySet(projectId: number, entries: CategorySetEntry[]): Promise<CategorySetResult>;
  /** Opens a category set JSON chosen by the user; null when the dialog was cancelled. Invalid files reject. */
  readCategorySetFile(): Promise<CategorySetEntry[] | null>;
  createProjectCategory(
    projectId: number,
    name: string,
    type: string,
    /** The options of a list category, each with its id when it already exists. */
    options?: CategoryOption[] | null,
  ): Promise<number>;
  updateProjectCategory(
    categoryId: number,
    name: string,
    type: string,
    options?: CategoryOption[] | null,
  ): Promise<void>;
  deleteProjectCategory(categoryId: number): Promise<void>;
  /** Saves the order the categories are shown in, as the ids are listed. */
  reorderProjectCategories(projectId: number, orderedIds: number[]): Promise<void>;
  getArticleCategories(articleId: number): Promise<ArticleCategory[]>;
  setArticleCategory(articleId: number, categoryId: number, value: string | null): Promise<void>;
  getAllProjectArticleCategories(projectId: number): Promise<ArticleCategory[]>;

  // ── Question Sets ─────────────────────────────────────────────────
  getQuestionSets(projectId: number | null): Promise<QuestionSet[]>;
  getQuestionSet(id: number): Promise<QuestionSet>;
  /** `questions` is the JSON-encoded list, as stored by QuestionSetRepository. */
  createQuestionSet(data: QuestionSetInput): Promise<QuestionSet>;
  updateQuestionSet(id: number, data: Partial<Omit<QuestionSetInput, 'project_id'>>): Promise<void>;
  deleteQuestionSet(id: number): Promise<void>;
  duplicateQuestionSet(id: number, projectId: number | null): Promise<number>;

  // ── Sync ──────────────────────────────────────────────────────────
  /** Writes the chosen packages to a .emmapcarc; without a choice, what always went. */
  exportProject(projectId: number, selection?: ProjectExportSelection): Promise<string | null>;
  importProject(filePath?: string): Promise<number | null>;

  // ── Agenda / Scientific Venues ─────────────────────────────────────
  getScientificVenues(): Promise<ScientificVenue[]>;
  createScientificVenue(venueData: Omit<ScientificVenue, 'id' | 'created_at'>): Promise<ScientificVenue>;
  updateScientificVenue(id: number, venueData: Omit<ScientificVenue, 'id' | 'created_at'>): Promise<ScientificVenue>;
  deleteScientificVenue(id: number): Promise<boolean>;
  toggleMilestoneStatus(milestoneId: number, status: MilestoneStatus): Promise<boolean>;

  // ── Updates & Contingencies ─────────────────────────────────────────
  getUpdateStatus(): Promise<UpdateStatusResponse>;
  checkForUpdates(): Promise<UpdateInfoPayload | null>;
  downloadUpdate(): Promise<void>;
  installUpdate(): Promise<void>;
  /** Puts the pre-update snapshot back (the current library is saved first) and restarts the app. */
  restoreUpdateSnapshot(): Promise<void>;
  onUpdateStatusChange(callback: (status: UpdateStatusResponse) => void): () => void;
  onUpdateDownloadProgress(callback: (progress: DownloadProgressPayload) => void): () => void;
}
