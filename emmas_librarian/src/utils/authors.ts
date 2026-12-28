// "PJ", "A. M.", "J.-P.": the given names of a family-first name, abbreviated.
const INITIALS = /^(?:\p{Lu}\.?[- ]?){1,4}$/u;

// "Webster, PJ, Moore, AM": every other part is initials, so the commas pair up. Web of Science names were stored
// like this before they were joined with ";" (Arca 185).
function pairFamilyInitials(parts: string[]): string[] | null {
  if (parts.length % 2 !== 0 || !parts.every((part, i) => i % 2 === 0 || INITIALS.test(part.trim()))) return null;
  return parts.filter((_, i) => i % 2 === 0).map((family, i) => `${family.trim()}, ${parts[i * 2 + 1].trim()}`);
}

// Chinese, Japanese and Korean names are written whole in one word.
const WHOLE_NAME_SCRIPT = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u;

// Degrees and fellowships, without their dots, as clinical journals send them inside the family name.
const DEGREE =
  /^(?:PhD|PHD|DPhil|MPhil|MSc|BSc|MPH|MBA|MHA|MSN|MEd|DBA|DDS|DMD|DNP|DPT|DVM|DSc|ScD|DrPH|EdD|PsyD|PharmD|RPh|MBBS|MBChB|FRCP|FRCS|FACS|FACP|FACC|FAAN)$/;
// Degrees too, but also what "Garcia Lopez, MA" has for initials in the Web of Science.
const DEGREE_OR_INITIALS = /^(?:MD|DO|MS|MA|BA|BS|RN|PT|NP|PA|JD)$/;
const withoutDots = (part: string): string => part.replace(/[.\s]/g, '');
const isSureDegree = (part: string): boolean => DEGREE.test(withoutDots(part));

// "Szidarovszky, Tamas, Jono, Maho": the same pairs with the given names written out. A list of full names ("Ana
// Silva, Bruno Costa") has several words in every part, so most would-be surnames being one word tells them apart.
function pairFamilyGiven(parts: string[]): string[] | null {
  const names = parts.map((part) => part.trim());
  if (names.length % 2 !== 0 || names.some((name) => WHOLE_NAME_SCRIPT.test(name) || isSureDegree(name))) return null;
  const families = names.filter((_, i) => i % 2 === 0);
  const oneWord = families.filter((family) => !family.includes(' ')).length;
  if (oneWord <= families.length / 2) return null;
  return families.map((family, i) => `${family}, ${names[i * 2 + 1]}`);
}

// "A, B" with one comma is two authors only when both sides look like full names ("Ana Silva, Bruno
// Costa"); "Doe, John" is one author written family-first.
function splitCommaList(authors: string): string[] {
  // Crossref leaves an empty entry where the author is an institution.
  const parts = authors.split(',').filter((part) => part.trim());
  if (parts.length !== 2) return pairFamilyInitials(parts) ?? pairFamilyGiven(parts) ?? parts;
  const [first, second] = parts.map((p) => p.trim());
  return first.includes(' ') && second.includes(' ') ? [first, second] : [`${first}, ${second}`];
}

/**
 * Individual author names from the `authors` column: ";"-separated ("Silva, A.; Costa, B.", Scopus, Web of Science,
 * manual), ","-separated full names ("Ana Silva, Bruno Costa", OpenAlex) or ","-separated family and given names.
 *
 * @example splitAuthorNames('Silva, A.; Costa, B.') // ['Silva, A.', 'Costa, B.']
 */
export function splitAuthorNames(authors?: string | null): string[] {
  if (!authors) return [];
  const raw = authors.includes(';') ? authors.split(';') : authors.includes(',') ? splitCommaList(authors) : [authors];
  return raw.map((name) => name.trim()).filter(Boolean);
}

// Written so only as a suffix: "JR" may be the initials of "van Berg, JR" ...
const SURE_SUFFIX = /^(?:[JS]r\.?|II|III)$/;
// ... unless the whole name is in capitals and it has a dot, which the initials of "SILVA SOUZA, JR" never have.
const CAPITAL_SUFFIX = /^[JS]R\.$/;

/** Whether what follows the comma of "Martin Luther King, Jr." is a suffix, so the name is written given name first. */
const isSuffixOf = (name: string, afterComma: string): boolean =>
  name.includes(' ') && (SURE_SUFFIX.test(afterComma) || (CAPITAL_SUFFIX.test(afterComma) && !/\p{Ll}/u.test(name)));

const isDegree = (part: string): boolean => isSureDegree(part) || DEGREE_OR_INITIALS.test(withoutDots(part));
// Any way of writing it, for a name known to have the given names first.
const GENERATION = /^(?:[JS]r\.?|[JS]R\.?|II|III|IV)$/;

/** "Edward R., Jr. Dyer", from a base that keeps the suffix with the given names, as "Edward R. Dyer, Jr.". */
function familyBeforeSuffix(parts: string[]): string[] {
  const [first, ...rest] = parts;
  const [, suffix, family] = /^(\S+)\s+(.+)$/.exec(rest[rest.length - 1] ?? '') ?? [];
  if (!suffix || !(GENERATION.test(suffix) || isSureDegree(suffix))) return parts;
  const before = rest.slice(0, -1);
  if (!before.every((part) => GENERATION.test(part) || isDegree(part))) return parts;
  return [`${first} ${family}`, ...before, suffix];
}

/**
 * A name with the given names first, without its degrees and with the suffix after the surname: "Hiroshi Kunikata,
 * MD, PhD" is "Hiroshi Kunikata", and "Frank Smith, Jr., MD" is "Frank Smith Jr.". When something else is left
 * ("Webster, PJ, Moore, MD"), the commas separate people and nothing changes.
 */
function plainGivenFirst(parts: string[]): string[] {
  const [first, ...rest] = familyBeforeSuffix(parts);
  // "Moore, MD" and "van Berg, MD" open with a surname, so there it is initials.
  if (!first.includes(' ') || /^\p{Ll}/u.test(first)) return withoutSureDegrees(parts);
  const others = rest.filter((part) => !isDegree(part));
  if (others.length === 0) return [first];
  return others.length === 1 && GENERATION.test(others[0]) ? [`${first} ${others[0]}`] : parts;
}

/** "Attia, Zachi, MD, PhD" as "Attia, Zachi". Two capitals alone are initials here ("Garcia Lopez, MA"). */
function withoutSureDegrees(parts: string[]): string[] {
  if (!parts.some(isSureDegree)) return parts;
  const kept = parts.slice(0, parts.map(isDegree).lastIndexOf(false) + 1);
  const onePerson = kept.length === 1 ? kept[0].includes(' ') : kept.length === 2 && !kept[0].includes(' ');
  return onePerson ? kept : parts;
}

// What OpenAlex sends as one name may be several people ("D. MANJU , M. KOTESWARA RAO , PADMINI DEBBARMA", or two
// joined by ";"), or have a comma left at an end ("Mohammed AlQarni,", ", C. Vignesh"). Nobody has four parts; with
// three, "Attia, Zachi, I" is one person, and full names are three.
function unbundleNames(name: string, givenFirst: boolean): string[] {
  const trimmed = name.replace(/^[\s,;]+|[\s,;]+$/g, '');
  const pieces = trimmed.split(',').map((part) => part.trim());
  const parts = givenFirst ? plainGivenFirst(pieces) : withoutSureDegrees(pieces);
  const fullNames = parts.filter((part) => part.includes(' ') || WHOLE_NAME_SCRIPT.test(part)).length;
  const isList = trimmed.includes(';') || parts.length > 3 || (parts.length === 3 && fullNames > 1);
  return isList ? splitAuthorNames(trimmed) : [parts.join(', ')];
}

/**
 * The `authors` column for the names a database sent, given names first: joined with "," when that text gives the
 * same names back, and with ";" when a comma would be read otherwise ("Wei, Jason", or four one-word names, which
 * look like two pairs).
 *
 * @example joinAuthorNames(['Wei, Jason', 'Denny Zhou']) // 'Wei, Jason; Denny Zhou'
 */
export function joinAuthorNames(names: string[]): string {
  const people = names.flatMap((name) => unbundleNames(name, true)).filter(Boolean);
  const column = people.join(', ');
  const readBack = splitAuthorNames(column);
  const same = readBack.length === people.length && readBack.every((name, i) => name === people[i]);
  return same ? column : people.join('; ');
}

interface SourceAuthor {
  name: string;
  /** The Web of Science only sends "Family, Given" in one piece; the others send the given names apart. */
  givenFirst: boolean;
}

/** The authors as the database sent them, each one apart, or [] when the record has none that can be read. */
function sourceAuthors(cslJson: unknown): SourceAuthor[] {
  try {
    const record = typeof cslJson === 'string' ? JSON.parse(cslJson) : cslJson;
    const people: unknown = record?.author;
    if (!Array.isArray(people)) return [];
    return people.map((person) => ({
      name: person?.literal || `${person?.given || ''} ${person?.family || ''}`.trim(),
      givenFirst: !person?.literal && Boolean(person?.given),
    }));
  } catch {
    // Malformed record: the column alone is still readable.
    return [];
  }
}

/**
 * Individual author names of an article. "Dall Pozzo, Bryan Rafael" cannot be told from two people by its text, but
 * the record of the database keeps the names apart; it is used while the column still says the same, so an edit wins.
 *
 * @example articleAuthorNames({ authors: article.authors, csl_json: article.csl_json }) // ['Dall Pozzo, Bryan Rafael']
 */
export function articleAuthorNames(article: { authors?: string | null; csl_json?: unknown }): string[] {
  const people = article.csl_json ? sourceAuthors(article.csl_json) : [];
  const unedited = people.length > 0 && people.map(({ name }) => name).join(', ') === article.authors;
  if (!unedited) return splitAuthorNames(article.authors);
  return people.flatMap(({ name, givenFirst }) => unbundleNames(name, givenFirst)).filter(Boolean);
}

export interface AuthorName {
  family: string;
  /** '' for a single name ("Platão") or an institution written as one word. */
  given: string;
}

// "J.", "D.A.", "J.-P.", "S-H" or a lone letter. Before a dot a letter may be small, as Scopus writes the "da" of
// "Carvalho M.C.d.C.", or bring a second one, as in "Ivanov Yu.A.". U+2010 is the hyphen some bases use.
const SURE_INITIALS =
  /^\p{Lu}(?:\p{Ll}(?=\.))?(?:(?:\.[-\u2010]?|[-\u2010])(?:\p{Lu}(?:\p{Ll}(?=\.))?|\p{Ll}(?=\.)))*\.?$/u;
const ONE_INITIAL = /[-\u2010]?(?:\p{Lu}\p{Ll}(?=\.)|\p{L})/gu;
// "PJ". Three capitals are more often a surname ("RAO").
const TWO_CAPITALS = /^\p{Lu}{2}\.?$/u;
const SUFFIX = /^(?:[js]r\.?|j[uú]nior|filho|neto|sobrinho|ii|iii|iv|2nd|3rd)$/iu;
// Suffixes people also carry as their only surname: "Maria C. Neto".
const SURNAME_SUFFIX = /^(?:j[uú]nior|filho|neto|sobrinho)$/iu;

/** "PJ" and "P.J." become "P. J."; "S-H" becomes "S.-H.". */
const spacedInitials = (tokens: string[]): string =>
  (tokens.join('').match(ONE_INITIAL) ?? [])
    .map((initial) => `${initial.replace('\u2010', '-')}.`)
    .join(' ')
    .replace(/ -/g, '-');

/** Two capitals are initials after "Webster", but a surname in "WEI LI", where everything is in capitals. */
const isInitials = (word: string, words: string[]): boolean =>
  (SURE_INITIALS.test(word) && !/^[js]r\.$/iu.test(word)) ||
  (TWO_CAPITALS.test(word) && words.some((other) => /\p{Ll}/u.test(other)));

/** Whether the last word follows a surname ("João Silva Júnior", "King ML Jr") instead of being one. */
function endsInSuffix(words: string[]): boolean {
  const last = words[words.length - 1];
  // With two words it is the surname ("Pedro Neto") or initials ("Smith JR").
  if (words.length < 3 || !SUFFIX.test(last)) return false;
  // A name that opens with a particle opens with its surname, so "da Silva JR" ends in initials.
  if (TWO_CAPITALS.test(last) && /^\p{Ll}/u.test(words[0])) return false;
  return !(SURNAME_SUFFIX.test(last) && isInitials(words[words.length - 2], words));
}

/**
 * Family and given names of one author, whichever way the base wrote it: "Souza, Ana", "Ana Souza" (OpenAlex, arXiv)
 * or "Souza A." (Scopus). An institution of several words cannot be told from a person, and is read as one.
 *
 * @example nameParts('Keever J.') // { family: 'Keever', given: 'J.' }
 */
export function nameParts(name: string): AuthorName {
  const comma = name.indexOf(',');
  if (comma > 0) {
    const [family, given] = [name.slice(0, comma).trim(), name.slice(comma + 1).trim()];
    return isSuffixOf(family, given) ? nameParts(`${family} ${given}`) : { family, given };
  }
  const words = name.replace(/,/g, ' ').trim().split(/\s+/);
  if (endsInSuffix(words)) {
    const { family, given } = nameParts(words.slice(0, -1).join(' '));
    return { family: `${family} ${words[words.length - 1]}`, given };
  }
  const lastFull = words.map((word) => isInitials(word, words)).lastIndexOf(false);
  // "Souza A.": initials after the last full word.
  if (lastFull >= 0 && lastFull < words.length - 1) {
    return { family: words.slice(0, lastFull + 1).join(' '), given: spacedInitials(words.slice(lastFull + 1)) };
  }
  return { family: words[words.length - 1], given: words.slice(0, -1).join(' ') };
}

/**
 * The family name of the first author, or null when there are no authors.
 *
 * @example firstSurname('Ana Souza, Bruno Lima') // 'Souza'
 */
export function firstSurname(authors?: string | null): string | null {
  const [first] = splitAuthorNames(authors);
  return first ? nameParts(first).family || null : null;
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
