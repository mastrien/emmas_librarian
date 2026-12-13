import { describe, expect, it } from 'vitest';
import { DEFAULT_EXPORT_SELECTION, type ProjectExportSelection } from '../../../../src/types/projectExport';
import type { ProjectRows } from '../projectRows';
import { selectProjectRows } from '../projectSelection';

const OPEN = 1;
const RESTRICTED = 2;
const UNKNOWN = 3;
const TRASHED = 4;

const rows = (): ProjectRows => ({
  project: { id: 1, name: 'Tese', writing_pad: 'rascunho', about_markdown: 'sobre', screening_inclusion: 'x' },
  articles: [
    { id: OPEN, is_oa: 1, local_file_path: '/a.pdf' },
    { id: RESTRICTED, is_oa: 0, local_file_path: '/b.pdf' },
    { id: UNKNOWN, is_oa: null, local_file_path: '/c.pdf' },
    { id: TRASHED, is_oa: 1, deleted_at: '2026-01-01', local_file_path: '/d.pdf' },
  ],
  searchHistory: [{ id: 1 }],
  projectDocs: [{ id: 1 }],
  massiveInvs: [{ id: 1 }],
  projCategories: [{ id: 1 }],
  articleCategories: [{ article_id: RESTRICTED }, { article_id: OPEN }],
  annotations: [
    { id: 1, article_id: RESTRICTED },
    { id: 2, article_id: OPEN, deleted_at: '2026-01-01' },
  ],
  highlights: [
    { id: 1, article_id: RESTRICTED },
    { id: 2, article_id: OPEN },
  ],
  investigationResults: [{ article_id: RESTRICTED }, { article_id: OPEN }],
  prismaStudyLinks: [{ article_id: OPEN, study_article_id: RESTRICTED }],
  diaryEntries: [{ id: 1 }],
  diaryHistory: [{ id: 1 }],
  searchMonitors: [{ search_id: 1 }],
  searchMonitorSeen: [{ search_id: 1 }],
  askConversations: [{ id: 7 }, { id: 8 }],
  askMessages: [
    { conversation_id: 7, answer: JSON.stringify({ claims: [{ citations: [{ articleId: OPEN }] }] }) },
    { conversation_id: 8, answer: JSON.stringify({ claims: [{ citations: [{ articleId: RESTRICTED }] }] }) },
  ],
});

const choose = (extra: Partial<ProjectExportSelection>) =>
  selectProjectRows(rows(), { ...DEFAULT_EXPORT_SELECTION, ...extra });
const ids = (list: Record<string, unknown>[] | undefined, key = 'id') => (list ?? []).map((r) => r[key]);

describe('selectProjectRows (Arca 264)', () => {
  it('by default keeps everything that always went, and neither monitors nor conversations', () => {
    const out = choose({});

    expect(ids(out.articles)).toEqual([OPEN, RESTRICTED, UNKNOWN, TRASHED]);
    expect([out.diaryEntries, out.diaryHistory, out.annotations].map((l) => l?.length)).toEqual([1, 1, 2]);
    expect([out.searchMonitors, out.askConversations, out.askMessages]).toEqual([[], [], []]);
    expect(out.project.writing_pad).toBe('rascunho');
  });

  it('leaves restricted and unknown access out together with everything that derives from them', () => {
    const out = choose({ restrictedArticles: false });

    expect(ids(out.articles)).toEqual([OPEN, TRASHED]);
    expect(ids(out.annotations)).toEqual([2]);
    expect(ids(out.highlights)).toEqual([2]);
    expect(ids(out.articleCategories, 'article_id')).toEqual([OPEN]);
    expect(ids(out.investigationResults, 'article_id')).toEqual([OPEN]);
    expect(out.prismaStudyLinks).toEqual([]);
  });

  it('can send the restricted articles without their PDFs', () => {
    const out = choose({ restrictedPdfs: false });

    expect(out.articles.map((a) => a.local_file_path)).toEqual(['/a.pdf', null, null, '/d.pdf']);
  });

  it('drops what is in the trash', () => {
    const out = choose({ trash: false });

    expect(ids(out.articles)).toEqual([OPEN, RESTRICTED, UNKNOWN]);
    expect(ids(out.annotations)).toEqual([1]);
  });

  it.each([
    ['diary', 'diaryEntries'],
    ['diaryVersions', 'diaryHistory'],
    ['notes', 'highlights'],
    ['categories', 'projCategories'],
    ['investigations', 'massiveInvs'],
    ['searchHistory', 'searchHistory'],
    ['quickAccess', 'projectDocs'],
  ] as const)('takes the whole %s package out', (name, list) => {
    expect(choose({ [name]: false })[list]).toEqual([]);
  });

  it('blanks the project texts and criteria left out', () => {
    const out = choose({ projectTexts: false, screening: false });

    expect([out.project.writing_pad, out.project.about_markdown, out.project.screening_inclusion]).toEqual([
      null,
      null,
      '',
    ]);
  });

  it('sends monitors only with the search history they belong to', () => {
    expect(choose({ monitors: true }).searchMonitors).toHaveLength(1);
    expect(choose({ monitors: true, searchHistory: false }).searchMonitors).toEqual([]);
  });

  it('keeps back a conversation that quotes an article left out', () => {
    const out = choose({ conversations: true, restrictedArticles: false });

    expect(ids(out.askConversations)).toEqual([7]);
    expect(ids(out.askMessages, 'conversation_id')).toEqual([7]);
  });
});
