import { describe, expect, it } from 'vitest';
import { articleAuthorNames, articleAuthors } from '../../../../src/utils/authors';
import type { NormalizedArticle } from '../../types';
import { normalizeArxiv } from '../arxiv';
import { normalizeCrossref } from '../crossref';
import { normalizeEuropePmc } from '../europePmc';
import { normalizeIeee } from '../ieee';
import { normalizeOpenAlex } from '../openAlex';

const arxivEntry = { id: 'http://arxiv.org/abs/2609.32552v1', title: 'T', summary: '', published: '2026-09-01' };

// How each database sends the same list of names.
const DATABASES: [string, (names: string[]) => NormalizedArticle][] = [
  [
    'OpenAlex',
    (names) => normalizeOpenAlex({ authorships: names.map((display_name) => ({ author: { display_name } })) }),
  ],
  ['Crossref', (names) => normalizeCrossref({ author: names.map((family) => ({ family })) })],
  ['Europe PMC', (names) => normalizeEuropePmc({ authorList: { author: names.map((fullName) => ({ fullName })) } })],
  ['IEEE', (names) => normalizeIeee({ authors: { authors: names.map((full_name) => ({ full_name })) } })],
  ['arXiv', (names) => normalizeArxiv({ ...arxivEntry, authors: names.map((name) => ({ name })) })],
];

describe.each(DATABASES)('the authors column of %s', (_database, normalize) => {
  it('separates with semicolons when a name has a comma (Arca 463)', () => {
    expect(normalize(['Wei, Jason', 'Denny Zhou']).authors).toBe('Wei, Jason; Denny Zhou');
  });

  it('keeps commas between full names', () => {
    expect(normalize(['Ana Silva', 'Bruno Costa']).authors).toBe('Ana Silva, Bruno Costa');
  });

  it.each([
    ['at the end', ['Mohammed AlQarni,', 'Tariq S. Nazer'], 'Mohammed AlQarni, Tariq S. Nazer'],
    ['at the start', ['R. Javiprabha', ', C. Vignesh'], 'R. Javiprabha, C. Vignesh'],
    ['before a semicolon', ['Mohammed AlQarni,;', 'Tariq S. Nazer'], 'Mohammed AlQarni, Tariq S. Nazer'],
  ])('drops a separator left %s of a name', (_label, names, expected) => {
    expect(normalize(names).authors).toBe(expected);
  });

  it('drops the degrees, but not the initials after a particle', () => {
    expect(normalize(['Howard S. Smith, MD', 'Jane Roe, RN, PhD']).authors).toBe('Howard S. Smith, Jane Roe');
    expect(normalize(['Aman Allah Zamani, PhD Candidate']).authors).toBe('Aman Allah Zamani');
    expect(normalize(['van Berg, MD', 'Ana Souza']).authors).toBe('van Berg, MD; Ana Souza');
  });

  // OpenAlex sends some names family first in one piece, and the given name is no title.
  it.each([
    'Dall Pozzo, Bryan',
    'Dall Pozzo, Jean-Paul',
    'Dall Pozzo, McKenzie',
    'Dall Pozzo, J.P.',
    'Dall Pozzo, J.R.R.',
    'DALL POZZO, BRYAN',
    'Dall Pozzo, JP',
  ])('keeps the given name of "%s"', (name) => {
    expect(normalize([name, 'Ana Souza']).authors).toBe(`${name}; Ana Souza`);
  });

  it('puts the suffix after the family name (Crossref 10.1086/126761)', () => {
    const names = ['Edward R., Jr. Dyer', 'George S., III Mumford'];

    expect(normalize(names).authors).toBe('Edward R. Dyer Jr., George S. Mumford III');
  });

  it('keeps apart two one-word names sent as one (OpenAlex W7137386724)', () => {
    const article = normalize(['蔡雅惠;邱琬淳']);

    expect(article.authors).toBe('蔡雅惠; 邱琬淳');
    expect(articleAuthorNames(article)).toEqual(['蔡雅惠', '邱琬淳']);
  });

  // OpenAlex W7216580124 sends twelve people as two names.
  it('gives back each person of a name that holds several', () => {
    const article = normalize(['D. MANJU , M. KOTESWARA RAO , PADMINI DEBBARMA', 'John Smith']);

    expect(article.authors).toBe('D. MANJU, M. KOTESWARA RAO, PADMINI DEBBARMA, John Smith');
    expect(articleAuthorNames(article)).toEqual(['D. MANJU', 'M. KOTESWARA RAO', 'PADMINI DEBBARMA', 'John Smith']);
  });
});

describe('the surname Crossref sends apart', () => {
  it('is still there for the references after the search saves the article (Arca 594)', () => {
    const work = { author: [{ given: 'Maria', family: 'Garcia Lopez', sequence: 'first' }] };

    expect(articleAuthors(normalizeCrossref(work))).toEqual([{ family: 'Garcia Lopez', given: 'Maria' }]);
  });
});
