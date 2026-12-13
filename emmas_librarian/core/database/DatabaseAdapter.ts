import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import { ProjectRepository } from './ProjectRepository';
import { SettingsRepository } from './SettingsRepository';
import { PlainTextSecretStore, type SecretStore } from '../ports/SecretStore';
import { ArticleRepository } from './ArticleRepository';
import { ArticleCategoryRepository } from './ArticleCategoryRepository';
import { PdfLibraryRepository } from './PdfLibraryRepository';
import { HistoryRepository, type SearchRunDetails } from './HistoryRepository';
import { DocumentRepository } from './DocumentRepository';
import { AnnotationRepository } from './AnnotationRepository';
import { TrashRepository } from './TrashRepository';
import { MassiveInvestigationRepository } from './MassiveInvestigationRepository';
import { ScreeningDecisionRepository, type ScreeningExportRow } from './ScreeningDecisionRepository';
import { ScreeningLabelRepository } from './ScreeningLabelRepository';
import { PrismaOriginRepository } from './PrismaOriginRepository';
import { SearchMonitorRepository } from './SearchMonitorRepository';
import { PdfChunkIndexRepository } from './PdfChunkIndexRepository';
import { AskConversationRepository } from './AskConversationRepository';
import { ScreeningSuggestionRepository } from './ScreeningSuggestionRepository';
import { ArticleVectorRepository } from './ArticleVectorRepository';
import { PrismaStudyRepository } from './PrismaStudyRepository';
import { initializeSchema } from './schemaMigrations';
import { LibrarySync } from '../sync/LibrarySync';
import type { CategoryKind, CategorySetEntry, CategorySetResult } from '../../src/utils/categoryTemplates';

import {
  Project,
  ProjectNavCounts,
  ScreeningSummary,
  Article,
  Annotation,
  Highlight,
  DiaryEntry,
  ProjectDocument,
  ProjectCategory,
  CategoryOptionsInput,
  ArticleCategory,
  PrismaSourceInput,
} from '../../src/types';

export interface ArticleInput {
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
  issn?: string;
  citation_count?: number;
  source_query: string;
  source_databases: string;
  csl_json: string;
  search_id?: number;
  is_oa?: number;
  publisher?: string;
  url?: string;
  accessed?: string;
}

export type HighlightWithComment = Highlight & { comment?: string };

export class DatabaseAdapter {
  private db: Database.Database;

  public projectRepo: ProjectRepository;
  public settingsRepo: SettingsRepository;
  public articleRepo: ArticleRepository;
  public articleCategoryRepo: ArticleCategoryRepository;
  public pdfLibraryRepo: PdfLibraryRepository;
  public historyRepo: HistoryRepository;
  public documentRepo: DocumentRepository;
  public annotationRepo: AnnotationRepository;
  public trashRepo: TrashRepository;
  public investigationRepo: MassiveInvestigationRepository;
  public screeningDecisionRepo: ScreeningDecisionRepository;
  public screeningLabelRepo: ScreeningLabelRepository;
  public prismaOriginRepo: PrismaOriginRepository;
  public searchMonitorRepo: SearchMonitorRepository;
  public pdfChunkIndexRepo: PdfChunkIndexRepository;
  public askConversationRepo: AskConversationRepository;
  public screeningSuggestionRepo: ScreeningSuggestionRepository;
  public articleVectorRepo: ArticleVectorRepository;
  public prismaStudyRepo: PrismaStudyRepository;
  /** The phone sync of this library; installs nothing until it is first used (docs/sincronizacao-celular.md). */
  public librarySync: LibrarySync;

  // A constructor that throws leaves no adapter to close, so the file would stay locked (Windows) for
  // anything that replaces it before the process exits: the post-update restore failed with EPERM on a
  // library that was "not a database" until this closed the connection on every failure.
  // Without a SecretStore the API keys are read and written as plain text; every shell that opens the
  // user's library must pass its own (Electron: SafeStorageSecretStore).
  constructor(dbPath: string, secrets: SecretStore = new PlainTextSecretStore()) {
    this.db = new Database(dbPath);
    try {
      this.configureConnection();
      this.projectRepo = new ProjectRepository(this.db);
      this.settingsRepo = new SettingsRepository(this.db, secrets);
      this.articleRepo = new ArticleRepository(this.db);
      this.articleCategoryRepo = new ArticleCategoryRepository(this.db);
      this.pdfLibraryRepo = new PdfLibraryRepository(this.db);
      this.historyRepo = new HistoryRepository(this.db);
      this.documentRepo = new DocumentRepository(this.db);
      this.annotationRepo = new AnnotationRepository(this.db);
      this.trashRepo = new TrashRepository(this.db, this.projectRepo);
      this.investigationRepo = new MassiveInvestigationRepository(this.db);
      this.screeningDecisionRepo = new ScreeningDecisionRepository(this.db);
      this.screeningLabelRepo = new ScreeningLabelRepository(this.db, this.screeningDecisionRepo);
      this.prismaOriginRepo = new PrismaOriginRepository(this.db);
      this.searchMonitorRepo = new SearchMonitorRepository(this.db);
      this.pdfChunkIndexRepo = new PdfChunkIndexRepository(this.db);
      this.askConversationRepo = new AskConversationRepository(this.db);
      this.screeningSuggestionRepo = new ScreeningSuggestionRepository(this.db);
      this.articleVectorRepo = new ArticleVectorRepository(this.db);
      this.prismaStudyRepo = new PrismaStudyRepository(this.db);
      this.librarySync = new LibrarySync(this.db);
      this.initSchema();
    } catch (err) {
      this.db.close();
      throw err;
    }
  }

  private configureConnection(): void {
    this.loadSqliteVec(this.db);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
  }

  private loadSqliteVec(db: Database.Database): void {
    try {
      let loadablePath = sqliteVec.getLoadablePath();
      if (
        loadablePath.toLowerCase().includes('app.asar') &&
        !loadablePath.toLowerCase().includes('app.asar.unpacked')
      ) {
        loadablePath = loadablePath.replace(/app\.asar/i, 'app.asar.unpacked');
      }
      db.loadExtension(loadablePath);
    } catch (err) {
      console.error('Failed to load sqlite-vec extension', err);
    }
  }

  public getDB(): Database.Database {
    return this.db;
  }

  private initSchema() {
    initializeSchema(this.db, () => this.pdfLibraryRepo.backfillExistingPdfs());
  }

  // --- Project ---
  createProject(name: string): Project {
    return this.projectRepo.createProject(name);
  }
  getProject(id: number): Project | undefined {
    return this.projectRepo.getProject(id);
  }
  getProjectAbout(id: number): string {
    return this.projectRepo.getProjectAbout(id);
  }
  updateProjectAbout(id: number, markdown: string): void {
    return this.projectRepo.updateProjectAbout(id, markdown);
  }
  getProjectNavCounts(id: number): ProjectNavCounts {
    return this.projectRepo.getNavCounts(id);
  }
  markProjectOpened(id: number): void {
    return this.projectRepo.markProjectOpened(id);
  }
  getScreeningSummaries(): Record<number, ScreeningSummary> {
    return this.projectRepo.getScreeningSummaries();
  }
  updateProjectWritingPad(id: number, content: string) {
    return this.projectRepo.updateProjectWritingPad(id, content);
  }
  getProjectWritingPad(id: number): string | null {
    return this.projectRepo.getProjectWritingPad(id);
  }
  updateProject(id: number, name: string): void {
    return this.projectRepo.updateProject(id, name);
  }
  deleteProject(id: number): void {
    return this.projectRepo.deleteProject(id);
  }
  deleteProjectPermanent(id: number): void {
    return this.projectRepo.deleteProjectPermanent(id);
  }
  getAllProjects(): Project[] {
    return this.projectRepo.getAllProjects();
  }

  // --- Article ---
  findDuplicateArticle(projectId: number, doi: string | null | undefined, title: string): Article | undefined {
    return this.articleRepo.findDuplicateArticle(projectId, doi, title);
  }
  saveArticle(projectId: number, data: ArticleInput): number {
    return this.articleRepo.saveArticle(projectId, data);
  }
  getArticle(id: number): Article | undefined {
    return this.articleRepo.getArticle(id);
  }
  getArticlesByProject(projectId: number): Article[] {
    return this.articleRepo.getArticlesByProject(projectId);
  }
  updateArticleFilePath(articleId: number, path: string | null): void {
    return this.articleRepo.updateArticleFilePath(articleId, path);
  }
  // A status set on the project page wins over the triage: archiving there drops an inclusion, restoring drops
  // an exclusion (#49), so the review page never shows an article where the project page does not.
  updateArticleStatus(articleId: number, status: 'new' | 'read' | 'archived', archiveNote?: string): void {
    // 'Restaurar' sends 'new'; an article the triage archived goes back to what it was, so 'read' stays read.
    const before = status === 'new' ? this.screeningDecisionRepo.statusBefore(articleId) : null;
    this.articleRepo.updateArticleStatus(articleId, before ?? status, archiveNote);
    this.screeningDecisionRepo.followProjectStatus([articleId], status);
  }
  updateArticlesStatus(articleIds: number[], status: 'new' | 'read' | 'archived', archiveNote?: string): number {
    const changed = this.articleRepo.updateArticlesStatus(articleIds, status, archiveNote);
    this.screeningDecisionRepo.followProjectStatus(articleIds, status);
    return changed;
  }
  /** Each decided article's current screening decision (#49), for CSV and XLSX exports. */
  getScreeningExportRows(projectId: number): ScreeningExportRow[] {
    return this.screeningDecisionRepo.effectiveDecisions(projectId);
  }
  updateArticleMetadata(articleId: number, data: Partial<ArticleInput>): void {
    return this.articleRepo.updateArticleMetadata(articleId, data);
  }
  updateArticleAiSummary(articleId: number, summary: string): void {
    return this.articleRepo.updateArticleAiSummary(articleId, summary);
  }
  deleteArticle(id: number): void {
    return this.articleRepo.deleteArticle(id);
  }

  // --- Annotation & Highlight ---
  saveAnnotation(articleId: number, content: string): number {
    return this.annotationRepo.saveAnnotation(articleId, content);
  }
  getAnnotations(articleId: number): Annotation[] {
    return this.annotationRepo.getAnnotations(articleId);
  }
  updateAnnotation(id: number, content: string): void {
    return this.annotationRepo.updateAnnotation(id, content);
  }
  deleteAnnotation(id: number): void {
    return this.annotationRepo.deleteAnnotation(id);
  }
  saveHighlight(
    articleId: number,
    color: string,
    positionData: string,
    contentText: string | null,
    annotationId?: number,
  ): number {
    return this.annotationRepo.saveHighlight(articleId, color, positionData, contentText, annotationId);
  }
  getHighlights(articleId: number): HighlightWithComment[] {
    return this.annotationRepo.getHighlights(articleId);
  }
  deleteHighlight(id: number): void {
    return this.annotationRepo.deleteHighlight(id);
  }
  savePendingHighlight(
    articleId: number,
    quote: string,
    contextBefore: string,
    contextAfter: string,
    comment: string,
  ): number {
    return this.annotationRepo.savePendingHighlight(articleId, quote, contextBefore, contextAfter, comment);
  }
  getPendingHighlights(articleId: number): Highlight[] {
    return this.annotationRepo.getPendingHighlights(articleId);
  }
  deletePendingHighlight(id: number): void {
    return this.annotationRepo.deletePendingHighlight(id);
  }

  // --- Massive Investigation ---
  saveMassiveInvestigation(
    projectId: number,
    questions: string[],
    articlesIds: number[],
    modelUsed: string,
    status: string,
  ): number {
    return this.investigationRepo.saveMassiveInvestigation(projectId, questions, articlesIds, modelUsed, status);
  }
  getMassiveInvestigations(projectId: number): unknown[] {
    return this.investigationRepo.getMassiveInvestigations(projectId);
  }

  // --- Settings ---
  public getSetting(key: string): string | null {
    return this.settingsRepo.getSetting(key);
  }
  public setSetting(key: string, value: string): void {
    return this.settingsRepo.setSetting(key, value);
  }

  // --- History ---
  public saveSearchHistory(
    projectId: number,
    unifiedQuery: string,
    translatedQueries: Record<string, string>,
    totalResults: number,
    breakdown: Record<string, unknown>,
    details: SearchRunDetails = {},
  ): number {
    return this.historyRepo.saveSearchHistory(
      projectId,
      unifiedQuery,
      translatedQueries,
      totalResults,
      breakdown,
      details,
    );
  }
  public getSearchHistory(projectId: number): unknown[] {
    return this.historyRepo.getSearchHistory(projectId);
  }
  public revertSearch(searchId: number): void {
    return this.historyRepo.revertSearch(searchId);
  }
  public saveDiaryEntry(projectId: number, entryDate: string, content: string, expected?: string | null): void {
    return this.historyRepo.saveDiaryEntry(projectId, entryDate, content, expected);
  }
  public getDiaryEntries(projectId: number): DiaryEntry[] {
    return this.historyRepo.getDiaryEntries(projectId);
  }
  public getDiaryEntry(projectId: number, entryDate: string): DiaryEntry | undefined {
    return this.historyRepo.getDiaryEntry(projectId, entryDate);
  }
  public deleteDiaryEntry(projectId: number, entryDate: string): void {
    return this.historyRepo.deleteDiaryEntry(projectId, entryDate);
  }
  public getDiaryEntryHistory(projectId: number, entryDate: string): unknown[] {
    return this.historyRepo.getDiaryEntryHistory(projectId, entryDate);
  }
  public restoreDiaryEntryVersion(versionId: number): void {
    return this.historyRepo.restoreDiaryEntryVersion(versionId);
  }

  // --- Documents ---
  public saveProjectDocument(
    projectId: number,
    title: string,
    url?: string | null,
    localFilePath?: string | null,
    category?: string | null,
  ): number {
    return this.documentRepo.saveProjectDocument(projectId, title, url, localFilePath, category);
  }
  public getProjectDocuments(projectId: number): ProjectDocument[] {
    return this.documentRepo.getProjectDocuments(projectId);
  }
  public updateProjectDocument(
    id: number,
    title: string,
    url: string | null,
    localFilePath: string | null,
    category: string | null,
  ): void {
    return this.documentRepo.updateProjectDocument(id, title, url, localFilePath, category);
  }
  public reorderProjectCategories(projectId: number, orderedIds: number[]): void {
    return this.projectRepo.reorderProjectCategories(projectId, orderedIds);
  }
  public reorderProjectDocuments(projectId: number, orderedIds: number[]): void {
    return this.documentRepo.reorderProjectDocuments(projectId, orderedIds);
  }
  public markProjectDocumentOpened(id: number): void {
    return this.documentRepo.markProjectDocumentOpened(id);
  }
  public deleteProjectDocument(id: number): void {
    return this.documentRepo.deleteProjectDocument(id);
  }

  // --- Categories ---
  public getProjectCategories(projectId: number): ProjectCategory[] {
    return this.projectRepo.getProjectCategories(projectId);
  }
  public createProjectCategory(
    projectId: number,
    name: string,
    type: CategoryKind,
    options?: CategoryOptionsInput,
  ): number {
    return this.projectRepo.createProjectCategory(projectId, name, type, options);
  }
  public applyCategorySet(projectId: number, entries: CategorySetEntry[]): CategorySetResult {
    return this.projectRepo.applyCategorySet(projectId, entries);
  }
  public updateProjectCategory(
    categoryId: number,
    name: string,
    type: CategoryKind,
    options?: CategoryOptionsInput,
  ): void {
    return this.projectRepo.updateProjectCategory(categoryId, name, type, options);
  }
  public syncProjectCategoryOptions(categoryId: number, options: { id?: number; name: string }[]): void {
    return this.projectRepo.syncProjectCategoryOptions(categoryId, options);
  }
  public deleteProjectCategory(categoryId: number): void {
    return this.projectRepo.deleteProjectCategory(categoryId);
  }
  public getArticleCategories(articleId: number): ArticleCategory[] {
    return this.articleCategoryRepo.getArticleCategories(articleId);
  }
  public getAllProjectArticleCategories(projectId: number): ArticleCategory[] {
    return this.articleCategoryRepo.getAllProjectArticleCategories(projectId);
  }
  public setArticleCategory(articleId: number, categoryId: number, value: string | null): void {
    return this.articleCategoryRepo.setArticleCategory(articleId, categoryId, value);
  }

  // --- Trash ---
  public getTrashItems(): unknown[] {
    return this.trashRepo.getTrashItems();
  }
  public restoreTrashItem(type: 'project' | 'article' | 'annotation', id: number): void {
    return this.trashRepo.restoreTrashItem(type, id);
  }
  public deleteTrashItemPermanent(type: 'project' | 'article' | 'annotation', id: number): void {
    return this.trashRepo.deleteTrashItemPermanent(type, id);
  }
  public emptyTrash(): void {
    return this.trashRepo.emptyTrash();
  }

  // --- PDF Library & Sync ---
  public getStoredPdfs(): unknown[] {
    return this.pdfLibraryRepo.getStoredPdfs();
  }
  public getArticlesForPdf(filePath: string): { id: number; title: string; project_id: number }[] {
    return this.pdfLibraryRepo.getArticlesForPdf(filePath);
  }
  public deletePdfRecord(filePath: string): void {
    return this.pdfLibraryRepo.deletePdfRecord(filePath);
  }
  public deletePdfLibraryRecord(filePath: string): number[] {
    return this.pdfLibraryRepo.deletePdfLibraryRecord(filePath);
  }
  public unlinkPdfFromArticle(articleId: number): void {
    return this.pdfLibraryRepo.unlinkPdfFromArticle(articleId);
  }
  public linkPdfToArticle(articleId: number, filePath: string): void {
    return this.pdfLibraryRepo.linkPdfToArticle(articleId, filePath);
  }
  public registerPdfInLibrary(filePath: string, hash: string, filename: string, size: number): void {
    return this.pdfLibraryRepo.registerPdfInLibrary(filePath, hash, filename, size);
  }
  /** Tags the articles a history entry logged with a PRISMA source, created the first time (#50). */
  public tagPrismaSearchEntry(projectId: number, searchId: number, source: Omit<PrismaSourceInput, 'id'>): void {
    this.prismaOriginRepo.tagSearchEntry(projectId, searchId, source);
  }

  public importArticlesFromProject(
    sourceProjectId: number,
    destProjectId: number,
    articleIds: number[],
    searchHistoryId: number,
  ): void {
    return this.articleRepo.importArticlesFromProject(sourceProjectId, destProjectId, articleIds, searchHistoryId);
  }
  public getPdfByHash(hash: string): any {
    return this.pdfLibraryRepo.getPdfByHash(hash);
  }

  // --- Maintenance ---
  // Full check: reads every page and index. Used where a bad file must never be copied (backups).
  public checkIntegrity(): boolean {
    return this.runIntegrityPragma('integrity_check');
  }

  // Cheaper than checkIntegrity (it skips index/content cross-checks), for the check that runs before
  // the window opens after an update.
  public checkQuickIntegrity(): boolean {
    return this.runIntegrityPragma('quick_check');
  }

  private runIntegrityPragma(pragma: 'integrity_check' | 'quick_check'): boolean {
    try {
      const result = this.db.pragma(pragma) as Record<string, unknown>[];
      if (!result || result.length === 0) return false;
      return result[0][pragma] === 'ok';
    } catch (e) {
      console.error(`Failed to run PRAGMA ${pragma}:`, e);
      return false;
    }
  }

  public checkpoint(): void {
    this.db.pragma('wal_checkpoint(TRUNCATE)');
  }

  public close(): void {
    this.db.close();
  }
}
