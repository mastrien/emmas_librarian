/**
 * What a shared project file (.emmapcarc) can carry, each a whole package (Arca 264): one takes the diary or leaves
 * it, never some of its pages. Articles and their PDFs are split by open and restricted access.
 */
export const EXPORT_PACKAGES = [
  'openArticles',
  'restrictedArticles',
  'openPdfs',
  'restrictedPdfs',
  'notes',
  'categories',
  'screening',
  'prisma',
  'investigations',
  'questionSets',
  'searchHistory',
  'quickAccess',
  'projectTexts',
  'diary',
  'diaryVersions',
  'trash',
  'monitors',
  'conversations',
] as const;

export type ExportPackage = (typeof EXPORT_PACKAGES)[number];

export type ProjectExportSelection = Record<ExportPackage, boolean>;

/** What goes when nothing is chosen: everything that always went. The last two never did, so they are asked for. */
export const DEFAULT_EXPORT_SELECTION = Object.fromEntries(
  EXPORT_PACKAGES.map((name) => [name, name !== 'monitors' && name !== 'conversations']),
) as ProjectExportSelection;
