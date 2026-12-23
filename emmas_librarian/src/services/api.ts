import type { ProjectExportSelection } from '../types/projectExport';
import type { AiScope } from '../utils/aiCancel';
import {
  IpcChannel,
  type Project,
  type ProjectNavCounts,
  type ScreeningSummary,
  type Article,
  type Highlight,
  type Annotation,
  type DiaryEntry,
  type PendingHighlight,
  type ProjectDocument,
  type MassiveInvestigation,
  type InvestigationResult,
  type ResultReview,
  type InvestigationAudit,
  type ScreeningDecision,
  type ScreeningLabel,
  type ScreeningLabelInput,
  type ScreeningStage,
  type PrismaImageFormat,
  type PrismaExportTables,
  type PrismaRecords,
  type PrismaSourceInput,
  type QueryASTNode,
  type DatabaseTranslationMap,
  type SearchHistoryItem,
  type SearchPreview,
  type SavedSearchSummary,
  AIModelConfig,
  AISkill,
  AIProvider,
  type UpdateStatusResponse,
  type UpdateInfoPayload,
  type DownloadProgressPayload,
} from '../types';
import { parseIpcError } from '../utils/AppError';
import type { IProjectService } from './ProjectServiceInterface';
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

// Highlights are stored with a numeric id and JSON-encoded position; the UI works with string ids and objects.
interface HighlightRow {
  id: number;
  article_id: number;
  color: string;
  position_data: string;
  content_text: string | null;
  annotation_id: number | null;
  comment?: string;
}

async function safeInvoke<TResponse = unknown>(channel: IpcChannel, ...args: unknown[]): Promise<TResponse> {
  try {
    return (await window.electronAPI.invoke(channel, ...args)) as TResponse;
  } catch (error) {
    throw parseIpcError(error);
  }
}

export const projectService: IProjectService = {
  getProjects: (): Promise<Project[]> => safeInvoke<Project[]>(IpcChannel.PROJECTS_GET_ALL),

  createProject: (name: string): Promise<Project> => safeInvoke<Project>(IpcChannel.PROJECTS_CREATE, name),

  getProject: (projectId: number): Promise<Project> => safeInvoke<Project>(IpcChannel.PROJECTS_GET_ONE, projectId),

  async updateProject(id: number, name: string): Promise<void> {
    await safeInvoke(IpcChannel.PROJECTS_UPDATE, id, name);
  },

  getProjectAbout: (projectId: number): Promise<string> => safeInvoke<string>(IpcChannel.PROJECTS_GET_ABOUT, projectId),

  updateProjectAbout: (projectId: number, markdown: string): Promise<void> =>
    safeInvoke(IpcChannel.PROJECTS_UPDATE_ABOUT, projectId, markdown),

  getProjectNavCounts: (projectId: number): Promise<ProjectNavCounts> =>
    safeInvoke<ProjectNavCounts>(IpcChannel.PROJECTS_GET_NAV_COUNTS, projectId),

  markProjectOpened: (projectId: number): Promise<void> => safeInvoke(IpcChannel.PROJECTS_MARK_OPENED, projectId),

  getScreeningSummaries: (): Promise<Record<number, ScreeningSummary>> =>
    safeInvoke<Record<number, ScreeningSummary>>(IpcChannel.PROJECTS_GET_SCREENING_SUMMARIES),

  getProjectWritingPad: (id: number): Promise<string | null> => safeInvoke(IpcChannel.PROJECTS_GET_WRITING_PAD, id),

  updateProjectWritingPad: (id: number, content: string): Promise<void> =>
    safeInvoke(IpcChannel.PROJECTS_UPDATE_WRITING_PAD, id, content),

  async deleteProject(id: number): Promise<void> {
    await safeInvoke(IpcChannel.PROJECTS_DELETE, id);
  },

  getSearchHistory: (projectId: number): Promise<SearchHistoryItem[]> =>
    safeInvoke(IpcChannel.PROJECTS_GET_SEARCH_HISTORY, projectId),

  async revertSearch(searchId: number): Promise<void> {
    await safeInvoke(IpcChannel.SEARCH_REVERT, searchId);
  },

  previewSearch: (
    projectId: number,
    queryMap: Record<string, string>,
    limits: SearchLimits,
    sortBy: string,
    unifiedQuery: string,
    queryState?: string,
  ): Promise<SearchPreview> =>
    safeInvoke(IpcChannel.SEARCH_PREVIEW, projectId, queryMap, limits, sortBy, unifiedQuery, queryState),

  saveSearchPreview: (previewId: string): Promise<SavedSearchSummary> =>
    safeInvoke(IpcChannel.SEARCH_SAVE_PREVIEW, previewId),

  async discardSearchPreview(previewId: string): Promise<void> {
    await safeInvoke(IpcChannel.SEARCH_DISCARD_PREVIEW, previewId);
  },

  translateQuery: (ast: QueryASTNode): Promise<DatabaseTranslationMap> =>
    safeInvoke(IpcChannel.SEARCH_TRANSLATE_QUERY, ast),

  getArticles: (projectId: number): Promise<Article[]> => safeInvoke(IpcChannel.ARTICLES_GET_BY_PROJECT, projectId),

  exportCsv: (projectId: number): Promise<string | null> => safeInvoke(IpcChannel.EXPORT_CSV, projectId),

  exportXlsx: (projectId: number): Promise<string | null> => safeInvoke(IpcChannel.EXPORT_XLSX, projectId),

  exportSearchReport: (projectId: number, format: SearchReportFormat): Promise<string | null> =>
    safeInvoke(IpcChannel.EXPORT_SEARCH_REPORT, projectId, format),

  exportBiblioshiny: (projectId: number): Promise<string | null> =>
    safeInvoke(IpcChannel.EXPORT_BIBLIOSHINY, projectId),

  getArticle: (articleId: number): Promise<Article> => safeInvoke(IpcChannel.ARTICLES_GET_ONE, articleId),

  async updateArticleStatus(articleId: number, status: 'new' | 'read' | 'archived', note?: string): Promise<void> {
    await safeInvoke(IpcChannel.ARTICLES_UPDATE_STATUS, articleId, status, note);
  },

  updateArticlesStatus: (articleIds: number[], status: 'new' | 'read' | 'archived', note?: string): Promise<number> =>
    safeInvoke(IpcChannel.ARTICLES_UPDATE_STATUS_MANY, articleIds, status, note),

  async updateArticleMetadata(articleId: number, data: Partial<Article>): Promise<void> {
    await safeInvoke(IpcChannel.ARTICLES_UPDATE_METADATA, articleId, data);
  },

  async getHighlights(articleId: number): Promise<Highlight[]> {
    const rows = await safeInvoke<HighlightRow[]>(IpcChannel.HIGHLIGHTS_GET, articleId);
    return rows.map((h) => ({
      id: String(h.id),
      article_id: h.article_id,
      color: h.color,
      position_data: JSON.parse(h.position_data),
      content_text: h.content_text,
      annotation_id: h.annotation_id,
      comment: h.comment,
    }));
  },

  async createHighlight(
    articleId: number,
    color: string,
    positionData: unknown,
    contentText: string | null,
    annotationContent?: string,
  ): Promise<{ id: number; annotation_id: number | null }> {
    const positionDataStr = JSON.stringify(positionData);
    const id = await safeInvoke<number>(
      IpcChannel.HIGHLIGHTS_CREATE,
      articleId,
      color,
      positionDataStr,
      contentText,
      annotationContent,
    );
    return { id, annotation_id: annotationContent ? -1 : null };
  },

  getAnnotations: (articleId: number): Promise<Annotation[]> =>
    safeInvoke<Annotation[]>(IpcChannel.ANNOTATIONS_GET, articleId),

  async createAnnotation(articleId: number, content: string): Promise<{ id: number }> {
    const id = await safeInvoke<number>(IpcChannel.ANNOTATIONS_CREATE, articleId, content);
    return { id };
  },

  async updateAnnotation(id: number, content: string): Promise<void> {
    await safeInvoke(IpcChannel.ANNOTATIONS_UPDATE, id, content);
  },

  async deleteAnnotation(id: number): Promise<void> {
    await safeInvoke(IpcChannel.ANNOTATIONS_DELETE, id);
  },

  async deleteHighlight(id: number): Promise<void> {
    await safeInvoke(IpcChannel.HIGHLIGHTS_DELETE, id);
  },

  getSetting: (key: string): Promise<string | null> => safeInvoke(IpcChannel.SETTINGS_GET, key),

  async setSetting(key: string, value: string): Promise<void> {
    await safeInvoke(IpcChannel.SETTINGS_SET, key, value);
  },

  getAiModelConfigs: (): Promise<AIModelConfig[]> => safeInvoke(IpcChannel.AI_MODEL_CONFIG_GET_ALL),

  async updateAiModelConfig(skill: AISkill, provider: AIProvider, modelName: string): Promise<void> {
    await safeInvoke(IpcChannel.AI_MODEL_CONFIG_UPDATE, skill, provider, modelName);
  },

  async restoreAiModelConfigDefaults(): Promise<void> {
    await safeInvoke(IpcChannel.AI_MODEL_CONFIG_RESTORE);
  },

  openPdfDialog: (): Promise<string | null> => safeInvoke(IpcChannel.DIALOG_OPEN_FILE),

  openMultiplePdfsDialog: (): Promise<string[]> => safeInvoke(IpcChannel.DIALOG_OPEN_MULTIPLE_FILES),

  saveExportedFile: (content: string, defaultPath: string): Promise<boolean> =>
    safeInvoke(IpcChannel.DIALOG_SAVE_FILE, content, defaultPath),

  saveExportedPdf: (html: string, defaultPath: string): Promise<boolean> =>
    safeInvoke(IpcChannel.DIALOG_SAVE_PDF, html, defaultPath),

  uploadPdf: (articleId: number, filePath: string): Promise<string> =>
    safeInvoke(IpcChannel.PDF_UPLOAD, articleId, filePath),

  async unlinkPdf(articleId: number): Promise<void> {
    await safeInvoke(IpcChannel.PDF_UNLINK, articleId);
  },

  fetchOpenAccessPdf: (articleId: number): Promise<OpenAccessOutcome> =>
    safeInvoke(IpcChannel.PDF_FETCH_OPEN_ACCESS, articleId),

  createManualArticle: (projectId: number, data: Partial<Article>, sourceFilePath?: string): Promise<number> =>
    safeInvoke(IpcChannel.ARTICLES_CREATE_MANUAL, projectId, data, sourceFilePath),

  createArticlesFromPdfs: (projectId: number, filePaths: string[]): Promise<number> =>
    safeInvoke(IpcChannel.ARTICLES_CREATE_FROM_PDFS, projectId, filePaths),

  getPdfBuffer: (articleId: number): Promise<ArrayBuffer> => safeInvoke(IpcChannel.PDF_GET, articleId),

  getStoredPdfs: () => safeInvoke(IpcChannel.PDF_LIBRARY_LIST),

  deletePdfLibraryRecord: (filePath: string): Promise<number[]> => safeInvoke(IpcChannel.PDF_LIBRARY_DELETE, filePath),

  async linkPdfToArticle(articleId: number, filePath: string): Promise<void> {
    await safeInvoke(IpcChannel.PDF_LIBRARY_LINK, articleId, filePath);
  },

  uploadPdfToLibrary: (filePath: string): Promise<string> => safeInvoke(IpcChannel.PDF_LIBRARY_UPLOAD, filePath),

  importArticlesFromProject: (sourceProjectId: number, destProjectId: number, articleIds: number[]): Promise<number> =>
    safeInvoke(IpcChannel.ARTICLES_IMPORT_FROM_PROJECT, sourceProjectId, destProjectId, articleIds),

  // Project Documents
  async openProjectDocument(url?: string, localFilePath?: string): Promise<void> {
    await safeInvoke(IpcChannel.PROJECT_DOCUMENT_OPEN_EXTERNAL, url, localFilePath);
  },

  // Diary
  getDiaryEntries: (projectId: number): Promise<unknown[]> => safeInvoke(IpcChannel.DIARY_GET_ALL, projectId),

  getDiaryEntry: (projectId: number, entryDate: string): Promise<DiaryEntry | null> =>
    safeInvoke(IpcChannel.DIARY_GET_ONE, projectId, entryDate),

  async saveDiaryEntry(projectId: number, entryDate: string, content: string, expected?: string | null): Promise<void> {
    await safeInvoke(IpcChannel.DIARY_SAVE, projectId, entryDate, content, expected);
  },

  async deleteDiaryEntry(projectId: number, entryDate: string): Promise<void> {
    await safeInvoke(IpcChannel.DIARY_DELETE, projectId, entryDate);
  },

  getTrashItems: () => safeInvoke(IpcChannel.TRASH_GET_ITEMS),

  async restoreTrashItem(type: 'project' | 'article' | 'annotation', id: number): Promise<void> {
    await safeInvoke(IpcChannel.TRASH_RESTORE_ITEM, type, id);
  },

  async deleteTrashItemPermanent(type: 'project' | 'article' | 'annotation', id: number): Promise<void> {
    await safeInvoke(IpcChannel.TRASH_PERMANENT_DELETE, type, id);
  },

  async emptyTrash(): Promise<void> {
    await safeInvoke(IpcChannel.TRASH_EMPTY);
  },

  getDiaryEntryHistory: (projectId: number, entryDate: string) =>
    safeInvoke(IpcChannel.DIARY_GET_HISTORY, projectId, entryDate),

  async restoreDiaryEntryVersion(versionId: number): Promise<void> {
    await safeInvoke(IpcChannel.DIARY_RESTORE_VERSION, versionId);
  },

  exportBackup: (): Promise<string | null> => safeInvoke(IpcChannel.BACKUP_EXPORT),

  restoreBackupOverride: (): Promise<boolean> => safeInvoke(IpcChannel.BACKUP_RESTORE_OVERRIDE),

  restoreBackupMerge: (): Promise<number | null> => safeInvoke(IpcChannel.BACKUP_RESTORE_MERGE),

  async listAutoBackups(): Promise<{ filename: string; date: string; sizeBytes: number }[]> {
    return safeInvoke(IpcChannel.BACKUP_LIST_AUTO);
  },

  restoreAutoBackup: (filename: string): Promise<boolean> => safeInvoke(IpcChannel.BACKUP_RESTORE_AUTO, filename),

  getAppVersion: (): Promise<string> => safeInvoke(IpcChannel.APP_GET_VERSION),

  // Access from a phone over the local network (#32)
  getRemoteAccessStatus: (): Promise<RemoteAccessStatus> => safeInvoke(IpcChannel.REMOTE_ACCESS_GET_STATUS),

  setRemoteAccessEnabled: (enabled: boolean): Promise<RemoteAccessStatus> =>
    safeInvoke(IpcChannel.REMOTE_ACCESS_SET_ENABLED, enabled),

  startRemotePairing: (): Promise<RemotePairingInvite> => safeInvoke(IpcChannel.REMOTE_ACCESS_START_PAIRING),

  cancelRemotePairing: (): Promise<void> => safeInvoke(IpcChannel.REMOTE_ACCESS_CANCEL_PAIRING),

  revokeRemoteDevice: (deviceId: string): Promise<RemoteAccessStatus> =>
    safeInvoke(IpcChannel.REMOTE_ACCESS_REVOKE_DEVICE, deviceId),

  // Sync with a paired phone: pairing, and the review of what the phone changed (the dry run)
  startPhoneSyncPairing: (): Promise<SyncPairingInvite> => safeInvoke(IpcChannel.REMOTE_ACCESS_START_SYNC_PAIRING),

  revokePhoneSync: (): Promise<RemoteAccessStatus> => safeInvoke(IpcChannel.REMOTE_ACCESS_REVOKE_SYNC_DEVICE),

  listPhoneChanges: (): Promise<PendingPhoneChange[]> => safeInvoke(IpcChannel.REMOTE_ACCESS_LIST_PHONE_CHANGES),

  applyPhoneChanges: (opIds: string[]): Promise<PhoneChangeDecision[]> =>
    safeInvoke(IpcChannel.REMOTE_ACCESS_APPLY_PHONE_CHANGES, opIds),

  rejectPhoneChanges: (opIds: string[]): Promise<PhoneChangeDecision[]> =>
    safeInvoke(IpcChannel.REMOTE_ACCESS_REJECT_PHONE_CHANGES, opIds),

  // AI
  async generateSummary(articleId: number): Promise<{ generalSummary: string; sectionSummary: string }> {
    return safeInvoke(IpcChannel.AI_GENERATE_SUMMARY, articleId);
  },

  getAskConversations: (): Promise<AskConversationSummary[]> => safeInvoke(IpcChannel.ASK_CONVERSATIONS_LIST),

  getAskConversation: (conversationId: number): Promise<AskConversation> =>
    safeInvoke(IpcChannel.ASK_CONVERSATION_GET, conversationId),

  async deleteAskConversation(conversationId: number): Promise<void> {
    await safeInvoke(IpcChannel.ASK_CONVERSATION_DELETE, conversationId);
  },

  sendAskQuestion: (input: AskQuestionInput): Promise<AskConversation> => safeInvoke(IpcChannel.ASK_SEND, input),

  cancelAi: (scope: AiScope): Promise<void> => safeInvoke(IpcChannel.AI_CANCEL, scope),

  getAskCoverage: (projectIds: number[]): Promise<ProjectIndexCoverage> =>
    safeInvoke(IpcChannel.ASK_COVERAGE, projectIds),

  getAskIndexPlan: (target: AskIndexTarget): Promise<AskIndexPlan> => safeInvoke(IpcChannel.ASK_INDEX_PLAN, target),

  getAskIndexProgress: (): Promise<AskIndexProgress | null> => safeInvoke(IpcChannel.ASK_INDEX_PROGRESS),

  indexAskMissing: (target: AskIndexTarget, replaceIndex = false): Promise<AskIndexResult> =>
    safeInvoke(IpcChannel.ASK_INDEX_MISSING, target, replaceIndex),

  getScreeningCriteria: (projectId: number): Promise<ScreeningCriteria> =>
    safeInvoke(IpcChannel.SCREENING_CRITERIA_GET, projectId),

  saveScreeningCriteria: (projectId: number, criteria: ScreeningCriteria): Promise<void> =>
    safeInvoke(IpcChannel.SCREENING_CRITERIA_SAVE, projectId, criteria),

  getScreeningSuggestions: (projectId: number): Promise<ScreeningSuggestion[]> =>
    safeInvoke(IpcChannel.SCREENING_SUGGESTIONS_LIST, projectId),

  suggestScreening: (articleId: number): Promise<ScreeningSuggestion> =>
    safeInvoke(IpcChannel.SCREENING_SUGGEST, articleId),

  getScreeningEngine: (): Promise<ScreeningEngineInfo> => safeInvoke(IpcChannel.SCREENING_ENGINE),

  isScreeningOrderOn: (projectId: number): Promise<boolean> => safeInvoke(IpcChannel.SCREENING_ORDER_GET, projectId),

  setScreeningOrderOn: (projectId: number, turnedOn: boolean): Promise<void> =>
    safeInvoke(IpcChannel.SCREENING_ORDER_SET, projectId, turnedOn),

  getArticleVectorPlan: (projectId: number): Promise<ArticleVectorPlan> =>
    safeInvoke(IpcChannel.SCREENING_VECTORS_PLAN, projectId),

  generateArticleVectors: (projectId: number): Promise<ArticleVectorStep> =>
    safeInvoke(IpcChannel.SCREENING_VECTORS_GENERATE, projectId),

  rankScreening: (projectId: number): Promise<ScreeningRank> => safeInvoke(IpcChannel.SCREENING_RANK, projectId),

  simulateScreening: (projectId: number): Promise<ScreeningSimulation> =>
    safeInvoke(IpcChannel.SCREENING_SIMULATE, projectId),

  evaluateClassifier: (projectId: number): Promise<ScreeningSuggestion[]> =>
    safeInvoke(IpcChannel.SCREENING_EVALUATE_CLASSIFIER, projectId),

  async massiveExtraction(
    articleId: number,
    questions: string[],
  ): Promise<Array<{ question: string; answer: string; quote: string | null }>> {
    return safeInvoke(IpcChannel.AI_MASSIVE_EXTRACTION, articleId, questions);
  },

  async extractMetadata(articleId: number): Promise<{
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
  }> {
    return safeInvoke(IpcChannel.AI_EXTRACT_METADATA, articleId);
  },

  getPendingHighlights: (articleId: number): Promise<PendingHighlight[]> =>
    safeInvoke(IpcChannel.PENDING_HIGHLIGHTS_GET, articleId),

  async deletePendingHighlight(id: number): Promise<void> {
    await safeInvoke(IpcChannel.PENDING_HIGHLIGHTS_DELETE, id);
  },

  // Project Documents
  getProjectDocuments: (projectId: number): Promise<ProjectDocument[]> =>
    safeInvoke(IpcChannel.PROJECT_DOCUMENTS_GET, projectId),

  async createProjectDocument(
    projectId: number,
    title: string,
    url?: string,
    sourceFilePath?: string,
    category?: string,
  ): Promise<number> {
    return safeInvoke(
      IpcChannel.PROJECT_DOCUMENTS_CREATE,
      projectId,
      title,
      url ?? null,
      sourceFilePath ?? null,
      category ?? null,
    );
  },

  async updateProjectDocument(
    id: number,
    title: string,
    url?: string,
    sourceFilePath?: string,
    category?: string,
  ): Promise<void> {
    // Electron IPC drops trailing undefined args — use null to keep arg positions
    await safeInvoke(
      IpcChannel.PROJECT_DOCUMENTS_UPDATE,
      id,
      title,
      url ?? null,
      sourceFilePath ?? null,
      category ?? null,
    );
  },

  async reorderProjectDocuments(projectId: number, orderedIds: number[]): Promise<void> {
    await safeInvoke(IpcChannel.PROJECT_DOCUMENTS_REORDER, projectId, orderedIds);
  },

  async deleteProjectDocument(id: number): Promise<void> {
    await safeInvoke(IpcChannel.PROJECT_DOCUMENTS_DELETE, id);
  },

  async markProjectDocumentOpened(id: number): Promise<void> {
    await safeInvoke(IpcChannel.PROJECT_DOCUMENTS_MARK_OPENED, id);
  },

  async openProjectDocumentExternal(url?: string, filePath?: string): Promise<void> {
    await safeInvoke(IpcChannel.PROJECT_DOCUMENT_OPEN_EXTERNAL, url, filePath);
  },

  // Massive Investigations
  getMassiveInvestigations: (projectId: number): Promise<MassiveInvestigation[]> =>
    safeInvoke(IpcChannel.MASSIVE_INVESTIGATIONS_GET, projectId),

  async saveMassiveInvestigation(
    projectId: number,
    questions: string[],
    articlesIds: number[],
    modelUsed: string,
    status: string,
  ): Promise<number> {
    return safeInvoke(IpcChannel.MASSIVE_INVESTIGATIONS_SAVE, projectId, questions, articlesIds, modelUsed, status);
  },

  // Investigation Results
  async saveInvestigationResults(
    investigationId: number,
    articleId: number,
    results: Array<{
      question: string;
      answer: string | null;
      quote: string | null;
      status: 'success' | 'error' | 'skipped';
      error_message: string | null;
    }>,
  ): Promise<void> {
    await safeInvoke(IpcChannel.INVESTIGATION_RESULTS_SAVE, investigationId, articleId, results);
  },
  getInvestigationAudit: (investigationId: number): Promise<InvestigationAudit | null> =>
    safeInvoke(IpcChannel.INVESTIGATION_AUDIT_GET, investigationId),

  saveInvestigationAudit: (investigationId: number, params: AuditParams): Promise<InvestigationAudit> =>
    safeInvoke(IpcChannel.INVESTIGATION_AUDIT_SAVE, investigationId, params),

  getInvestigationAuditsByProject: (projectId: number): Promise<InvestigationAudit[]> =>
    safeInvoke(IpcChannel.INVESTIGATION_AUDITS_BY_PROJECT, projectId),

  getScreeningLabels: (projectId: number): Promise<ScreeningLabel[]> =>
    safeInvoke(IpcChannel.SCREENING_LABELS_LIST, projectId),
  createScreeningLabel: (projectId: number, input: ScreeningLabelInput): Promise<ScreeningLabel> =>
    safeInvoke(IpcChannel.SCREENING_LABEL_CREATE, projectId, input),
  renameScreeningLabel: (labelId: number, name: string): Promise<ScreeningLabel> =>
    safeInvoke(IpcChannel.SCREENING_LABEL_RENAME, labelId, name),
  moveScreeningLabel: (labelId: number, step: -1 | 1): Promise<void> =>
    safeInvoke(IpcChannel.SCREENING_LABEL_MOVE, labelId, step),
  deleteScreeningLabel: (labelId: number, moveTo: number | null): Promise<void> =>
    safeInvoke(IpcChannel.SCREENING_LABEL_DELETE, labelId, moveTo),
  applyScreeningPreset: (projectId: number, presetKey: string): Promise<ScreeningLabel[]> =>
    safeInvoke(IpcChannel.SCREENING_PRESET_APPLY, projectId, presetKey),
  getScreeningDecisions: (projectId: number): Promise<ScreeningDecision[]> =>
    safeInvoke(IpcChannel.SCREENING_DECISIONS_LIST, projectId),
  decideScreening: (
    articleIds: number[],
    labelId: number,
    stage: ScreeningStage,
    note?: string | null,
  ): Promise<number> => safeInvoke(IpcChannel.SCREENING_DECIDE, articleIds, labelId, stage, note ?? null),
  undecideScreening: (articleIds: number[], stage: ScreeningStage): Promise<number> =>
    safeInvoke(IpcChannel.SCREENING_UNDECIDE, articleIds, stage),
  getPrismaRecords: (projectId: number): Promise<PrismaRecords> => safeInvoke(IpcChannel.PRISMA_RECORDS_GET, projectId),
  savePrismaSource: (projectId: number, input: PrismaSourceInput): Promise<PrismaRecords> =>
    safeInvoke(IpcChannel.PRISMA_SOURCE_SAVE, projectId, input),
  setPrismaOrigins: (projectId: number, articleIds: number[], sourceId: number | null): Promise<PrismaRecords> =>
    safeInvoke(IpcChannel.PRISMA_ORIGINS_SET, projectId, articleIds, sourceId),
  linkSameStudy: (projectId: number, articleId: number, otherId: number): Promise<PrismaRecords> =>
    safeInvoke(IpcChannel.PRISMA_STUDY_LINK, projectId, articleId, otherId),
  unlinkStudy: (projectId: number, studyArticleId: number): Promise<PrismaRecords> =>
    safeInvoke(IpcChannel.PRISMA_STUDY_UNLINK, projectId, studyArticleId),
  exportPrismaDiagram: (
    projectId: number,
    format: PrismaImageFormat,
    image: string,
    tables: PrismaExportTables,
  ): Promise<string | null> => safeInvoke(IpcChannel.EXPORT_PRISMA, projectId, format, image, tables),

  reviewInvestigationResult: (resultId: number, review: ResultReview): Promise<InvestigationResult> =>
    safeInvoke(IpcChannel.INVESTIGATION_RESULT_REVIEW, resultId, review),
  getInvestigationResults: (investigationId: number): Promise<InvestigationResult[]> =>
    safeInvoke(IpcChannel.INVESTIGATION_RESULTS_GET, investigationId),
  async getInvestigationResultsByArticle(investigationId: number, articleId: number): Promise<InvestigationResult[]> {
    return safeInvoke(IpcChannel.INVESTIGATION_RESULTS_GET_BY_ARTICLE, investigationId, articleId);
  },

  // Categories
  getProjectCategories: (projectId: number) => safeInvoke(IpcChannel.CATEGORIES_GET_PROJECT, projectId),

  applyCategorySet: (projectId: number, entries: CategorySetEntry[]): Promise<CategorySetResult> =>
    safeInvoke(IpcChannel.CATEGORIES_APPLY_SET, projectId, entries),

  readCategorySetFile: (): Promise<CategorySetEntry[] | null> => safeInvoke(IpcChannel.CATEGORIES_READ_SET_FILE),

  createProjectCategory: (
    projectId: number,
    name: string,
    type: string,
    options?: CategoryOption[] | null,
  ): Promise<number> => safeInvoke(IpcChannel.CATEGORIES_CREATE_PROJECT, projectId, name, type, options),

  async updateProjectCategory(
    categoryId: number,
    name: string,
    type: string,
    options?: CategoryOption[] | null,
  ): Promise<void> {
    await safeInvoke(IpcChannel.CATEGORIES_UPDATE_PROJECT, categoryId, name, type, options);
  },

  getSearchMonitors: (projectId: number): Promise<SearchMonitor[]> =>
    safeInvoke(IpcChannel.SEARCH_MONITORS_LIST, projectId),

  setSearchMonitor: (projectId: number, searchId: number, intervalDays: number | null): Promise<SearchMonitor[]> =>
    safeInvoke(IpcChannel.SEARCH_MONITOR_SET, projectId, searchId, intervalDays),

  getMonitorOverview: (): Promise<MonitorOverview> => safeInvoke(IpcChannel.SEARCH_MONITOR_OVERVIEW),

  checkDueMonitors: (): Promise<MonitorOverview> => safeInvoke(IpcChannel.SEARCH_MONITOR_CHECK),

  reviewMonitor: (searchId: number): Promise<SearchPreview> => safeInvoke(IpcChannel.SEARCH_MONITOR_REVIEW, searchId),

  async dismissMonitorNotice(searchId: number): Promise<void> {
    await safeInvoke(IpcChannel.SEARCH_MONITOR_DISMISS, searchId);
  },

  peekCitations: (seeds: CitationSeed[]): Promise<CitationSeedCount[]> =>
    safeInvoke(IpcChannel.SEARCH_PEEK_CITATIONS, seeds),

  previewCitations: (projectId: number, request: CitationRequest): Promise<SearchPreview> =>
    safeInvoke(IpcChannel.SEARCH_PREVIEW_CITATIONS, projectId, request),

  async deleteProjectCategory(categoryId: number): Promise<void> {
    await safeInvoke(IpcChannel.CATEGORIES_DELETE_PROJECT, categoryId);
  },

  async reorderProjectCategories(projectId: number, orderedIds: number[]): Promise<void> {
    await safeInvoke(IpcChannel.CATEGORIES_REORDER_PROJECT, projectId, orderedIds);
  },

  getArticleCategories: (articleId: number) => safeInvoke(IpcChannel.CATEGORIES_GET_ARTICLE, articleId),

  async setArticleCategory(articleId: number, categoryId: number, value: string | null): Promise<void> {
    await safeInvoke(IpcChannel.CATEGORIES_SET_ARTICLE, articleId, categoryId, value);
  },

  getAllProjectArticleCategories: (projectId: number) =>
    safeInvoke(IpcChannel.CATEGORIES_GET_ALL_PROJECT_ARTICLE, projectId),

  // Question Sets
  getQuestionSets: (projectId: number | null) =>
    safeInvoke(IpcChannel.QUESTION_SETS_LIST, projectId === undefined ? null : projectId),
  getQuestionSet: (id: number) => safeInvoke(IpcChannel.QUESTION_SETS_GET, id),
  createQuestionSet: (data) => safeInvoke(IpcChannel.QUESTION_SETS_CREATE, data),
  async updateQuestionSet(id: number, data): Promise<void> {
    await safeInvoke(IpcChannel.QUESTION_SETS_UPDATE, id, data);
  },
  async deleteQuestionSet(id: number): Promise<void> {
    await safeInvoke(IpcChannel.QUESTION_SETS_DELETE, id);
  },
  async duplicateQuestionSet(id: number, projectId: number | null): Promise<number> {
    return safeInvoke(IpcChannel.QUESTION_SETS_DUPLICATE, id, projectId === undefined ? null : projectId);
  },

  // Sync
  exportProject: (projectId: number, selection?: ProjectExportSelection): Promise<string | null> =>
    safeInvoke(IpcChannel.SYNC_EXPORT_PROJECT, projectId, selection),

  importProject: (filePath?: string): Promise<number | null> => safeInvoke(IpcChannel.SYNC_IMPORT_PROJECT, filePath),

  // Agenda / Scientific Venues
  getScientificVenues: () => safeInvoke(IpcChannel.SCIENTIFIC_VENUES_GET_ALL),
  createScientificVenue: (venueData) => safeInvoke(IpcChannel.SCIENTIFIC_VENUE_CREATE, venueData),
  updateScientificVenue: (id: number, venueData) => safeInvoke(IpcChannel.SCIENTIFIC_VENUE_UPDATE, { id, venueData }),
  deleteScientificVenue: (id: number): Promise<boolean> => safeInvoke(IpcChannel.SCIENTIFIC_VENUE_DELETE, id),
  toggleMilestoneStatus: (milestoneId: number, status): Promise<boolean> =>
    safeInvoke(IpcChannel.SCIENTIFIC_MILESTONE_TOGGLE_STATUS, { milestoneId, status }),

  // Updates & Contingencies
  getUpdateStatus: (): Promise<UpdateStatusResponse> => safeInvoke(IpcChannel.UPDATE_GET_STATUS),
  checkForUpdates: (): Promise<UpdateInfoPayload | null> => safeInvoke(IpcChannel.UPDATE_CHECK),
  async downloadUpdate(): Promise<void> {
    await safeInvoke(IpcChannel.UPDATE_DOWNLOAD);
  },
  async installUpdate(): Promise<void> {
    await safeInvoke(IpcChannel.UPDATE_INSTALL);
  },
  // The app restarts once the snapshot is in place, so this promise usually never settles.
  async restoreUpdateSnapshot(): Promise<void> {
    await safeInvoke(IpcChannel.UPDATE_RESTORE_SNAPSHOT);
  },
  onUpdateStatusChange: (callback: (status: UpdateStatusResponse) => void): (() => void) => {
    if (!window?.electronAPI?.on) return () => {};
    return window.electronAPI.on('update:status-changed', (data: unknown) => callback(data as UpdateStatusResponse));
  },
  onUpdateDownloadProgress: (callback: (progress: DownloadProgressPayload) => void): (() => void) => {
    if (!window?.electronAPI?.on) return () => {};
    return window.electronAPI.on('update:download-progress', (data: unknown) =>
      callback(data as DownloadProgressPayload),
    );
  },
};
