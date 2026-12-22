import { describe, expect, it } from 'vitest';
import type { QueryASTNode } from '../../../src/types';
import { QueryTranslator } from '../QueryTranslator';
import { readQueryMap } from '../searchQueryMap';

const inTitle = (value: string): QueryASTNode => ({ type: 'rule', field: 'title', operator: 'contains', value });

describe('readQueryMap', () => {
  it('keeps the texts the search page sends', () => {
    expect(readQueryMap({ openalex: 'title.search:rag', wos: '' })).toEqual({ openalex: 'title.search:rag', wos: '' });
  });

  it('takes what search:translateQuery answered, as it is (#204)', () => {
    const translated = new QueryTranslator().translate(inTitle('rag'));

    const queries = readQueryMap(translated);

    expect(Object.keys(queries)).toEqual(Object.keys(translated));
    expect(queries.arxiv).toBe(translated.arxiv.query);
  });

  it('refuses a base whose translation failed, with its reason, instead of leaving it out in silence', () => {
    const either: QueryASTNode = { type: 'group', logicalOperator: 'OR', children: [inTitle('a'), inTitle('b')] };
    const { openalex, crossref } = new QueryTranslator().translate(either);

    expect(() => readQueryMap({ openalex, crossref })).toThrow(`crossref não aceita esta busca: ${crossref.error}`);
  });

  it.each([
    ['an object without a query', { arxiv: { text: 'rag' } }, '{"text":"rag"}'],
    ['a number', { arxiv: 3 }, 'Offending value: 3'],
    ['nothing', { arxiv: null }, 'Offending value: null'],
    ['a base that does not exist', { pubmed: 'rag' }, 'Offending value: "pubmed"'],
    ['a list', ['rag'], 'Offending value: ["rag"]'],
    ['a text', 'rag', 'Offending value: "rag"'],
  ])('refuses %s, naming the value and the shape', (_name, queryMap, offending) => {
    expect(() => readQueryMap(queryMap)).toThrow(offending);
    expect(() => readQueryMap(queryMap)).toThrow('Expected shape: { <base>: "consulta" }, com bases entre openalex');
  });
});
