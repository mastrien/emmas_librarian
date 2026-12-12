import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { DiaryEntry } from '../../../types';
import { formatDiaryDate } from './diaryDates';

// What is printed to PDF: light colours whatever the app's theme, and no script or remote request but images.
const STYLE = `
  body { font-family: Georgia, 'Times New Roman', serif; color: #111; line-height: 1.55; font-size: 12pt; }
  h1 { font-size: 18pt; margin: 0 0 18pt; }
  article { margin-bottom: 22pt; }
  article > h2 { font-size: 13pt; border-bottom: 1px solid #999; padding-bottom: 3pt; break-after: avoid; }
  pre, code { font-family: Consolas, monospace; font-size: 10pt; white-space: pre-wrap; word-break: break-word; }
  table { border-collapse: collapse; } th, td { border: 1px solid #999; padding: 3pt 6pt; }
  blockquote { margin: 0; padding-left: 10pt; border-left: 3px solid #999; color: #444; }
  img { max-width: 100%; } a { color: #1d4ed8; word-break: break-word; }
`;
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:";

/**
 * The diary pages as a standalone document for printing. Raw HTML inside the markdown is not rendered, as on screen.
 *
 * @example const html = diaryHtml('Tese', pages);
 */
export function diaryHtml(project: string, pages: DiaryEntry[]): string {
  const document = (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="Content-Security-Policy" content={POLICY} />
        <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      </head>
      <body>
        <h1>Diário de pesquisa: {project}</h1>
        {pages.map((page) => (
          <article key={page.entry_date}>
            <h2>{formatDiaryDate(page.entry_date)}</h2>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{page.content}</ReactMarkdown>
          </article>
        ))}
      </body>
    </html>
  );
  return `<!DOCTYPE html>${renderToStaticMarkup(document)}`;
}
