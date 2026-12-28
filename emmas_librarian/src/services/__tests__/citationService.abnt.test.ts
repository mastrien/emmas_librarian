import { describe, expect, it } from 'vitest';
import { generateCitation } from '../citationService';
import type { Article } from '../../types';

// Arca 342: the reference list formats of NBR 6023:2018, as the IFPR manual gives them.
const article = (extra: Partial<Article> = {}): Article => ({
  id: 1,
  project_id: 1,
  status: 'new',
  title: 'Previsão de chuva com redes neurais',
  authors: 'Maria Lima; João Silva',
  year: 2024,
  journal: 'Revista Brasileira de Meteorologia',
  volume: '39',
  issue: '2',
  pages: '100-112',
  ...extra,
});

const START = 'LIMA, Maria; SILVA, João. Previsão de chuva com redes neurais.';

describe('ABNT reference of a journal article', () => {
  it('gives volume, number, pages with a hyphen and year, then the URL without brackets', () => {
    const cite = generateCitation(article({ url: 'https://exemplo.org/a', accessed: '2026-12-12' }));

    expect(cite).toBe(
      `${START} Revista Brasileira de Meteorologia, v. 39, n. 2, p. 100-112, 2024. ` +
        'Disponível em: https://exemplo.org/a. Acesso em: 12 dez. 2026.',
    );
  });

  it.each([
    ['pairs of family and given names (Arca 463)', 'Szidarovszky, Tamas, Jono, Maho', undefined],
    [
      'one author with two surnames and two given names (Arca 467)',
      'Dall Pozzo, Bryan Rafael',
      JSON.stringify({ author: [{ family: 'Dall Pozzo, Bryan Rafael' }] }),
    ],
  ])('names the authors of %s', (_label, authors, csl_json) => {
    const expected = csl_json ? 'DALL POZZO, Bryan Rafael. ' : 'SZIDAROVSZKY, Tamas; JONO, Maho. ';

    expect(generateCitation(article({ authors, csl_json }))).toMatch(new RegExp(`^${expected}`));
  });

  it.each([
    ['two surnames', 'Maria', 'Garcia Lopez', 'GARCIA LOPEZ, Maria. '],
    ['"da Silva"', 'João', 'da Silva', 'SILVA, João da. '],
    ['"dos Santos"', 'Maria', 'dos Santos', 'SANTOS, Maria dos. '],
  ])('writes %s from the fields Crossref sent apart (Arca 594)', (_label, given, family, expected) => {
    const csl_json = JSON.stringify({ author: [{ given, family, sequence: 'first' }] });

    const cite = generateCitation(article({ authors: `${given} ${family}`, csl_json }));

    expect(cite.startsWith(expected)).toBe(true);
  });

  it('leaves the degrees of the authors out (Crossref 10.5693/djo.02.2021.06.001)', () => {
    const author = [
      { given: 'Hiroshi', family: 'Kunikata, MD, PhD' },
      { given: 'Koji M.', family: 'Nishiguchi, MD, PhD' },
    ];
    const authors = 'Hiroshi Kunikata, MD, PhD, Koji M. Nishiguchi, MD, PhD';

    const cite = generateCitation(article({ authors, csl_json: JSON.stringify({ author }) }));

    expect(cite).toMatch(/^KUNIKATA, Hiroshi; NISHIGUCHI, Koji M\. /);
  });

  it('keeps the family name when the suffix comes with the given names (Crossref 10.1086/126761)', () => {
    const author = [
      { given: 'Edward R., Jr.', family: 'Dyer' },
      { given: 'George S., III', family: 'Mumford' },
    ];
    const authors = 'Edward R., Jr. Dyer, George S., III Mumford';

    const cite = generateCitation(article({ authors, csl_json: JSON.stringify({ author }) }));

    expect(cite).toMatch(/^DYER JR\., Edward R\.; MUMFORD III, George S\. /);
  });

  it.each(['10.1590/abc', 'https://doi.org/10.1590/abc'])('gives the DOI %s once when there is no URL', (doi) => {
    const cite = generateCitation(article({ doi, accessed: '2026-12-12' }));

    expect(cite).toBe(
      `${START} Revista Brasileira de Meteorologia, v. 39, n. 2, p. 100-112, 2024. DOI: https://doi.org/10.1590/abc.`,
    );
  });
});

describe('ABNT reference of a conference paper', () => {
  const paper = (extra: Partial<Article>) =>
    article({ journal: 'International Conference on Rain', volume: '', issue: '', publisher: 'IEEE', ...extra });
  const EXPECTED = `${START} In: INTERNATIONAL CONFERENCE ON RAIN, 2024. Anais [...]. [S. l.]: IEEE, 2024. p. 100-112.`;

  it.each(['proceedings-article', 'Conference Paper', 'Proceedings Paper', 'Conferences'])(
    'is recognised by the document type "%s"',
    (document_type) => {
      expect(generateCitation(paper({ document_type }))).toBe(EXPECTED);
    },
  );

  it('is recognised by the type in the imported CSL', () => {
    expect(generateCitation(paper({ csl_json: JSON.stringify({ type: 'paper-conference' }) }))).toBe(EXPECTED);
  });

  it('leaves the event out when its name is unknown', () => {
    const cite = generateCitation(paper({ journal: '', document_type: 'Conference Paper', publisher: '' }));

    expect(cite).not.toContain('In:');
    expect(cite).not.toContain('Anais');
  });
});
