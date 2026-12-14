import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { DiaryEntry } from '../../../types';
import { diaryDateParts } from './diaryDates';

// What is printed to PDF: light colours whatever the app's theme, and no script or remote request but images.
const STYLE = `
  body { font-family: Georgia, 'Times New Roman', serif; color: #111; line-height: 1.55; font-size: 12pt; }
  body > h1 { font-size: 18pt; margin: 0 0 18pt; }
  article { display: flow-root; margin-bottom: 22pt; }
  .day { float: left; width: 62pt; margin: 0; padding-right: 8pt; text-align: right; break-inside: avoid;
    border-right: 2px solid #4f46e5; font: 8.5pt Arial, sans-serif; color: #555; line-height: 1.35; }
  .day b { display: block; font-size: 24pt; line-height: 1.1; color: #111; }
  .day span { display: block; }
  .page { margin-left: 82pt; }
  .page > :first-child { margin-top: 0; }
  /* Headings written in a page stay below the day and the document title. */
  .page :is(h1, h2, h3, h4, h5, h6) { margin: 12pt 0 6pt; line-height: 1.3; break-after: avoid; }
  .page h1 { font-size: 13pt; } .page h2 { font-size: 12pt; }
  .page :is(h3, h4, h5, h6) { font-size: 11.5pt; font-style: italic; }
  pre, code { font-family: Consolas, monospace; font-size: 10pt; white-space: pre-wrap; word-break: break-word; }
  table { border-collapse: collapse; } th, td { border: 1px solid #999; padding: 3pt 6pt; }
  blockquote { margin: 0; padding-left: 10pt; border-left: 3px solid #999; color: #444; }
  img { max-width: 100%; } a { color: #1d4ed8; word-break: break-word; }
`;
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:";

// One day: the date in the margin, the written page beside it.
function DiaryDay({ page }: { page: DiaryEntry }) {
  const { day, month, weekday } = diaryDateParts(page.entry_date);
  return (
    <article>
      <h2 className="day">
        <b>{day}</b> <span>{month}</span> <span>{weekday}</span>
      </h2>
      <div className="page">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{page.content}</ReactMarkdown>
      </div>
    </article>
  );
}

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
          <DiaryDay key={page.entry_date} page={page} />
        ))}
      </body>
    </html>
  );
  return `<!DOCTYPE html>${renderToStaticMarkup(document)}`;
}
