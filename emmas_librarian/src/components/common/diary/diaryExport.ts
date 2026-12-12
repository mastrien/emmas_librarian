import type { DiaryEntry } from '../../../types';
import { formatDiaryDate } from './diaryDates';

// Arca 196: the diary as a file. Pages go from the oldest to the newest, the order one reads a research log.

export interface DiaryPeriod {
  /** YYYY-MM-DD, both inclusive; empty means no limit on that side. */
  from: string;
  to: string;
}

/**
 * The pages with text written within the period, oldest first.
 *
 * @example pagesInPeriod(entries, { from: '2026-03-01', to: '' })
 */
export function pagesInPeriod(entries: DiaryEntry[], period: DiaryPeriod): DiaryEntry[] {
  return entries
    .filter((e) => (e.content ?? '').trim() !== '')
    .filter((e) => (!period.from || e.entry_date >= period.from) && (!period.to || e.entry_date <= period.to))
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));
}

/** A markdown line as plain text: the marks go, the words and the link addresses stay. */
function plainLine(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^(>\s?)+/, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '$1 ($2)')
    .replace(/(\*\*|__|~~)(?=\S)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])\*(?=\S)([^*]+?)\*(?![\w*])/g, '$1$2')
    .replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1');
}

/**
 * Markdown without its marks. Fenced code is left as written, without the fences.
 *
 * @example plainText('## Método\n**ERA5** em [site](https://x.org)') // 'Método\nERA5 em site (https://x.org)'
 */
export function plainText(markdown: string): string {
  let inCode = false;
  return markdown
    .split('\n')
    .flatMap((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inCode = !inCode;
        return [];
      }
      return [inCode ? line : plainLine(line)];
    })
    .join('\n');
}

export function diaryMarkdown(project: string, pages: DiaryEntry[]): string {
  const body = pages.map((p) => `## ${formatDiaryDate(p.entry_date)}\n\n${p.content.trim()}\n`);
  return [`# Diário de pesquisa: ${project}\n`, ...body].join('\n');
}

export function diaryText(project: string, pages: DiaryEntry[]): string {
  const body = pages.map((p) => {
    const date = formatDiaryDate(p.entry_date);
    return `${date}\n${'-'.repeat(date.length)}\n${plainText(p.content.trim())}\n`;
  });
  return [`Diário de pesquisa: ${project}\n`, ...body].join('\n');
}

export function diaryJson(project: string, pages: DiaryEntry[]): string {
  const entries = pages.map((p) => ({ date: p.entry_date, content: p.content }));
  return JSON.stringify({ project, pages: entries }, null, 2);
}

/**
 * A file name from the project's, without the characters file systems refuse.
 *
 * @example diaryFileName('Chuva: Vale/2026', 'md') // 'diario_Chuva_ Vale_2026.md'
 */
export function diaryFileName(project: string, extension: string): string {
  return `diario_${project.replace(/[<>:"/\\|?*]/g, '_').trim() || 'projeto'}.${extension}`;
}
