// "PJ", "A. M.", "J.-P.": the given names of a family-first name, abbreviated.
const INITIALS = /^(?:\p{Lu}\.?[- ]?){1,4}$/u;

// "Webster, PJ, Moore, AM": every other part is initials, so the commas pair up. Web of Science names were stored
// like this before they were joined with ";" (Arca 185).
function pairFamilyInitials(parts: string[]): string[] | null {
  if (parts.length % 2 !== 0 || !parts.every((part, i) => i % 2 === 0 || INITIALS.test(part.trim()))) return null;
  return parts.filter((_, i) => i % 2 === 0).map((family, i) => `${family.trim()}, ${parts[i * 2 + 1].trim()}`);
}

// "A, B" with one comma is two authors only when both sides look like full names ("Ana Silva, Bruno
// Costa"); "Doe, John" is one author written family-first.
function splitCommaList(authors: string): string[] {
  const parts = authors.split(',');
  if (parts.length !== 2) return pairFamilyInitials(parts) ?? parts;
  const [first, second] = parts.map((p) => p.trim());
  return first.includes(' ') && second.includes(' ') ? [first, second] : [authors];
}

/**
 * Individual author names from the `authors` column: ";"-separated ("Silva, A.; Costa, B.", Scopus, Web of Science,
 * manual), ","-separated full names ("Ana Silva, Bruno Costa", OpenAlex) or ","-separated family and initials.
 *
 * @example splitAuthorNames('Silva, A.; Costa, B.') // ['Silva, A.', 'Costa, B.']
 */
export function splitAuthorNames(authors?: string | null): string[] {
  if (!authors) return [];
  const raw = authors.includes(';') ? authors.split(';') : authors.includes(',') ? splitCommaList(authors) : [authors];
  return raw.map((name) => name.trim()).filter(Boolean);
}

/**
 * The first authors and how many more, for one line under a title (boards 153 and 164); 'Autores desconhecidos'
 * when there are none.
 *
 * @example shortAuthorList('Silva, A.; Costa, B.; Lima, C.; Rocha, D.') // 'Silva, A.; Costa, B.; Lima, C.; +1'
 */
export function shortAuthorList(authors?: string | null, visible = 3): string {
  const names = splitAuthorNames(authors);
  if (names.length === 0) return 'Autores desconhecidos';
  const hidden = names.length - visible;
  return [...names.slice(0, visible), ...(hidden > 0 ? [`+${hidden}`] : [])].join('; ');
}
