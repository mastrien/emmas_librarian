import { describe, expect, it } from 'vitest';
import type { DiaryEntry } from '../../../../types';
import { diaryFileName, diaryJson, diaryMarkdown, diaryText, pagesInPeriod, plainText } from '../diaryExport';
import { diaryHtml } from '../diaryHtml';

const page = (entry_date: string, content: string): DiaryEntry => ({ id: 1, project_id: 1, entry_date, content });
const pages = [page('2026-03-05', 'Li **três** artigos.'), page('2026-03-09', '## Método\n- usar ERA5')];

describe('pagesInPeriod', () => {
  const all = [page('2026-03-09', 'b'), page('2026-03-05', 'a'), page('2026-03-07', '  '), page('2026-04-01', 'c')];
  const dates = (from: string, to: string) => pagesInPeriod(all, { from, to }).map((p) => p.entry_date);

  it('takes the written pages of the period, both ends included, oldest first', () => {
    expect(dates('', '')).toEqual(['2026-03-05', '2026-03-09', '2026-04-01']);
    expect(dates('2026-03-09', '')).toEqual(['2026-03-09', '2026-04-01']);
    expect(dates('2026-03-05', '2026-03-09')).toEqual(['2026-03-05', '2026-03-09']);
    expect(dates('2026-05-01', '')).toEqual([]);
  });
});

describe('plainText', () => {
  it.each([
    ['headings and quotes', '# Título\n> citado', 'Título\ncitado'],
    ['emphasis', 'um **forte**, um *leve*, um _outro_ e ~~riscado~~', 'um forte, um leve, um outro e riscado'],
    ['links and images', '[o artigo](https://x.org/a) ![mapa](m.png)', 'o artigo (https://x.org/a) mapa'],
    ['inline code', 'a coluna `year`', 'a coluna year'],
    ['what only looks like a mark', 'total_de_artigos = 2 * 3 * 4', 'total_de_artigos = 2 * 3 * 4'],
    ['fenced code, kept as written', '```py\nx = a_b * **c\n```', 'x = a_b * **c'],
  ])('handles %s', (_case, markdown, expected) => {
    expect(plainText(markdown)).toBe(expected);
  });
});

describe('the exported files', () => {
  it('writes markdown with a heading per day', () => {
    const file = diaryMarkdown('Tese', pages);

    expect(file).toContain('# Diário de pesquisa: Tese\n');
    expect(file).toContain('## quinta-feira, 5 de março de 2026\n\nLi **três** artigos.\n');
    expect(file.indexOf('5 de março')).toBeLessThan(file.indexOf('9 de março'));
  });

  it('writes plain text without the marks', () => {
    const file = diaryText('Tese', pages);

    expect(file).toContain('Li três artigos.');
    expect(file).toContain('Método\n- usar ERA5');
    expect(file).not.toContain('**');
  });

  it('writes JSON with the dates and the content as stored', () => {
    expect(JSON.parse(diaryJson('Tese', pages))).toEqual({
      project: 'Tese',
      pages: [
        { date: '2026-03-05', content: 'Li **três** artigos.' },
        { date: '2026-03-09', content: '## Método\n- usar ERA5' },
      ],
    });
  });

  it('writes a printable document that renders the markdown and no raw HTML', () => {
    const html = diaryHtml('Tese <1>', [page('2026-03-05', '**forte** <script>alert(1)</script>')]);

    expect(html).toContain('<strong>forte</strong>');
    expect(html).toContain('Tese &lt;1&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Content-Security-Policy');
  });

  it('sets the date in the margin, apart from the headings written in the page', () => {
    const html = diaryHtml('Tese', [page('2026-03-05', '## Método')]);

    expect(html).toContain('<h2 class="day"><b>5</b> <span>mar. 2026</span> <span>quinta-feira</span></h2>');
    expect(html).toContain('<div class="page"><h2>Método</h2></div>');
  });

  it('names the file after the project, without characters a file system refuses', () => {
    expect(diaryFileName('Chuva: Vale/2026', 'md')).toBe('diario_Chuva_ Vale_2026.md');
    expect(diaryFileName('', 'pdf')).toBe('diario_projeto.pdf');
  });
});
