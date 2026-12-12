import Cite from 'citation-js';
import { splitAuthorNames } from '../utils/authors';
import abntCsl from '../assets/csl/abnt.csl?raw';
import ptBrLocale from '../assets/csl/locales-pt-BR.xml?raw';

// Register ABNT templates and pt-BR locale
const cslPlugin = (Cite.plugins.config.get as any)('@csl');
if (cslPlugin) {
  cslPlugin.templates?.add?.('abnt', abntCsl);
  cslPlugin.locales?.add?.('pt-BR', ptBrLocale);
}

export type CitationStyle = 'abnt' | 'apa' | 'vancouver' | 'harvard1' | 'ieee';

export type CitationOutputFormat = 'text' | 'html' | 'bibtex';

export function parseAuthors(authorsStr: string): any[] {
  if (!authorsStr) return [];

  const rawAuthors = splitAuthorNames(authorsStr);

  return rawAuthors
    .map((authorStr) => {
      authorStr = authorStr.trim();
      if (!authorStr) return null;

      // If the individual author string has a comma, parse as "Family, Given"
      if (authorStr.includes(',')) {
        const parts = authorStr.split(',');
        if (parts.length === 2) {
          return { family: parts[0].trim(), given: parts[1].trim() };
        }
      }

      // Otherwise, parse as "Given Family"
      const parts = authorStr.split(/\s+/);
      if (parts.length > 1) {
        const family = parts.pop();
        const given = parts.join(' ');
        return { family, given };
      }
      return { literal: authorStr };
    })
    .filter(Boolean);
}

// How each database names a conference paper: "proceedings-article" (OpenAlex, Crossref), "Conference Paper" (Scopus),
// "Proceedings Paper" (Web of Science), "Conferences" (IEEE).
const CONFERENCE_TYPE = /proceeding|conference/i;

// Every other type is formatted as a journal article, the common case of the searched bases.
function citationTypeOf(documentType?: string, cslType?: string): 'paper-conference' | 'article-journal' {
  const conference = cslType === 'paper-conference' || CONFERENCE_TYPE.test(documentType ?? '');
  return conference ? 'paper-conference' : 'article-journal';
}

// The DOI without its resolver, which the styles add themselves.
const bareDoi = (doi?: string): string => (doi ?? '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');

export function generateCitation(
  article: any,
  style: CitationStyle = 'abnt',
  format: CitationOutputFormat = 'text',
  useEtAl: boolean = true,
): string {
  try {
    let finalStyle = style;
    if (!useEtAl) {
      const targetStyleName = `${style}-no-etal`;
      const config = (Cite.plugins.config.get as any)('@csl');
      if (config && config.templates) {
        const templates = config.templates;
        const hasTemplate =
          typeof templates.has === 'function' ? templates.has(targetStyleName) : !!templates.get(targetStyleName);
        if (!hasTemplate) {
          const baseXml = templates.get(style);
          if (baseXml) {
            const modifiedXml = baseXml
              .replace(/et-al-min="\d+"/g, 'et-al-min="99"')
              .replace(/et-al-use-first="\d+"/g, 'et-al-use-first="99"')
              .replace(/et-al-subsequent-min="\d+"/g, 'et-al-subsequent-min="99"')
              .replace(/et-al-subsequent-use-first="\d+"/g, 'et-al-subsequent-use-first="99"');
            templates.add(targetStyleName, modifiedXml);
          }
        }
        finalStyle = targetStyleName as any;
      }
    }
    const data: any = {
      id: article.id,
      title: article.title,
    };

    if (article.authors) {
      data.author = parseAuthors(article.authors);
    }

    if (article.year) {
      data.issued = { 'date-parts': [[article.year]] };
    }

    if (article.doi !== undefined) {
      data.DOI = article.doi ? article.doi.trim() : '';
    }

    if (article.journal !== undefined) {
      data['container-title'] = article.journal ? article.journal.trim() : '';
    }

    if (article.volume !== undefined) {
      data.volume = article.volume ? article.volume.trim() : '';
    }

    if (article.issue !== undefined) {
      data.issue = article.issue ? article.issue.trim() : '';
    }

    if (article.page !== undefined) {
      data.page = article.page ? article.page.trim() : '';
    } else if (article.pages !== undefined) {
      data.page = article.pages ? article.pages.trim() : '';
    }

    if (article.publisher) {
      data.publisher = article.publisher.trim();
    }

    if (article.url !== undefined) {
      data.URL = article.url ? article.url.trim() : '';
    }

    if (article.accessed) {
      const parts = article.accessed.split('-');
      if (parts.length === 3) {
        data.accessed = { 'date-parts': [[parseInt(parts[0]), parseInt(parts[1]), parseInt(parts[2])]] };
      }
    } else if (article.accessed === '') {
      data.accessed = undefined;
    }

    // Try to use csl_json if present, merging with our explicit data so manual edits take precedence
    let finalData = data;
    if (article.csl_json) {
      try {
        const cslData = JSON.parse(article.csl_json);
        finalData = { ...cslData, ...data };
      } catch (e) {
        console.error('Failed to parse csl_json', e);
      }
    }

    finalData = {
      ...finalData,
      type: citationTypeOf(article.document_type, finalData.type),
      DOI: bareDoi(finalData.DOI),
    };

    const cite = new Cite(finalData);

    if (format === 'bibtex') {
      return cite.format('bibtex');
    }

    return cite
      .format('bibliography', {
        format: format === 'html' ? 'html' : 'text',
        template: finalStyle,
        lang: style === 'abnt' ? 'pt-BR' : 'en-US',
      })
      .trim();
  } catch (error: unknown) {
    console.error('Error generating citation:', error);
    return `[Erro ao gerar citação: ${article?.title || 'artigo inválido'}]`;
  }
}
