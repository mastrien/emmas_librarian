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
  /^(?:[Pp][Hh][Dd]|DPhil|MPhil|M[Ss][Cc]|BSc|MPH|MBA|MHA|MSN|MEd|DBA|DDS|DMD|DNP|DPT|DVM|DSc|ScD|DrPH|EdD|PsyD|PharmD|RPh|MBBS|MBChB|FRCP|FRCS|FACS|FACP|FACC|FAAN)$/;
// Degrees too, but also what "Garcia Lopez, MA" has for initials in the Web of Science.
const DEGREE_OR_INITIALS = /^(?:MD|md|DO|MS|MA|BA|BS|BN|BP|RN|RD|PE|PT|NP|PA|JD)$/;
const withoutDots = (part: string): string => part.replace(/[.\s]/g, '');
const isOneDegree = (word: string): boolean =>
  DEGREE.test(withoutDots(word)) || DEGREE_OR_INITIALS.test(withoutDots(word));
// What follows a degree in "PhD Candidate in Civil Engineering", "PhD Senior Lecturer" and "BSc (Econ)".
const DEGREE_DETAIL =
  /^(?:candidate|student|scholar|fellow|researcher|lecturer|professor|senior|assistant|associate)$/i;

/** "PhD", "MD PhD" or "PhD Candidate"; "PhD Dyer" is not, since that would lose a surname. */
function isSureDegree(part: string): boolean {
  if (DEGREE.test(withoutDots(part))) return true;
  const words = part.split(/\s+/);
  const rest = words.slice(words.findIndex((word) => !DEGREE_OR_INITIALS.test(withoutDots(word))));
  const detail = rest.slice(1).find((word) => !isOneDegree(word));
  return DEGREE.test(withoutDots(rest[0])) && (!detail || DEGREE_DETAIL.test(detail) || /^[(\p{Ll}]/u.test(detail));
}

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

const isDegree = (part: string): boolean => isSureDegree(part) || isOneDegree(part);
// Any way of writing it, for a name known to have the given names first.
const GENERATION = /^(?:[JS]r\.?|[JS]R\.?|II|III|IV)$/;

// "BPharm", "PEng", "MD/PhD" or "CIH", "DABCC", "PMHNP-BC": no list has them all. A first name has one capital
// ("Bryan", "Jean-Paul") or is one of "McKenzie", "DeShawn", "LaToya"; two capitals may be initials.
const TITLE_SHAPE = /^(?:(?=.*\p{Ll})(?:[^-]*\p{Lu}){2}[^-]*|[\p{Lu}\d]{3,}(?:[-/][\p{Lu}\d]+)*)$/u;
const TWO_CAPITAL_NAME = /^(?:Mc|Mac|De|Di|Du|La|Le|O['\u2019])\p{Lu}\p{Ll}+$/u;

/** Whether a part after the comma of a name with the given names first is a title: "PhD", "BPharm", "BS Student". */
function isTitle(part: string, name: string): boolean {
  if (isDegree(part)) return true;
  const words = part.split(/\s+/);
  if (words.length > 1) return isOneDegree(words[0]) && words.some((w) => DEGREE_DETAIL.test(w) || w.startsWith('('));
  // In a name all in capitals a surname looks the same.
  const shape = part.replace(/\./g, '');
  return /\p{Ll}/u.test(name) && !SURE_INITIALS.test(part) && TITLE_SHAPE.test(shape) && !TWO_CAPITAL_NAME.test(shape);
}

/**
 * "Edward R., Jr. Dyer", from a base that keeps the suffix with the given names, as "Edward R. Dyer, Jr.". Only for
 * suffixes: after a degree comes "Candidate" or "Student", not the surname (Crossref 10.5055/ajdm.2019.0313).
 */
function familyBeforeSuffix(parts: string[]): string[] {
  const [first, second, ...others] = parts;
  const [, suffix, rest] = /^(\S+)\s+(.+)$/.exec(second ?? '') ?? [];
  if (!suffix || !GENERATION.test(suffix)) return parts;
  if (isDegree(rest)) return [first, suffix, rest, ...others];
  return [`${first} ${rest}`, suffix, ...others];
}

/** "Michael D. Kluger MD", of "Michael D. Kluger MD, MPH", without the degree. */
function withoutLastDegrees(name: string): string {
  const words = name.split(/\s+/);
  const last = words.map(isOneDegree).lastIndexOf(false);
  return last > 0 ? words.slice(0, last + 1).join(' ') : name;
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
  // One "MN" may be initials; in "RN, MN" both are titles.
  const inSequence = rest.length > 1 && rest.every((part) => TWO_CAPITALS.test(part) || isTitle(part, first));
  const others = rest.filter((part) => GENERATION.test(part) || !(inSequence || isTitle(part, first)));
  const name = rest.length > others.length ? withoutLastDegrees(first) : first;
  if (others.length === 0) return [name];
  return others.length === 1 && GENERATION.test(others[0]) ? [`${name} ${others[0]}`] : parts;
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

/** What an article says of its authors: the column people read and edit, and the record the database sent. */
export interface AuthoredRecord {
  authors?: string | null;
  csl_json?: unknown;
}

interface SourceAuthor {
  /** Family and given names, when the publisher sent them apart. */
  sent: AuthorName | null;
  name: string;
  /** The Web of Science only sends "Family, Given" in one piece; the others send the given names apart. */
  givenFirst: boolean;
}

/** One field of a Crossref name without the titles after its comma: "A., MD" is "A.". Null when a comma is left. */
function withoutFieldTitles(field: string): string | null {
  const [first, ...rest] = field.split(',').map((part) => part.trim().replace(/\s+/g, ' '));
  return first && rest.every((part) => !part || isDegree(part)) ? first : null;
}

/** Whether a family field holds part of the given names ("P. Bonev", "(Bud) Craig", "TR") or no surname ("Jr."). */
function isMisfiledFamily(family: string): boolean {
  if (/^[^\p{L}'\u2018\u2019]/u.test(family) || TWO_CAPITALS.test(family)) return true;
  if (SUFFIX.test(family)) return true;
  return family.split(/\s+/).some((word) => SURE_INITIALS.test(word) && word !== 'St.');
}

// "Dr.", "Mrs." or "Assoc. Prof. Dr." alone: the whole name is then in the family field. Not "Md.", which is a name.
const ONLY_HONORIFICS = /^(?:(?:Dr|Prof|Professor|Mrs?|Ms|Miss|Assoc|Asst|Smt|Shri|Er)\b\.?\s*)+$/i;

/** Whether the given names hold no name of their own: a title, or what the family field says again ("Ana Lima" twice). */
const isEmptyGiven = (given: string, family: string): boolean =>
  ONLY_HONORIFICS.test(given) || `${family} `.toLowerCase().startsWith(`${given} `.toLowerCase());

// "da Silva", "de la Torre", "van der Goes". In capitals only the Portuguese ones, since "Di Fiore" and "El Khayati"
// are filed under the particle.
const LEADING_PARTICLE =
  /^((?:[Dd](?:[AaEeOo]|[AaOo][Ss])|del|e|van|von|zu|zur|ten|ter)(?:\s(?:[Ll][Aa]|[Ll][AaOo][Ss]|den|der|de|['\u2018\u2019]t))?)\s(\p{L}.*)$/u;

/** "da Silva, João" as "Silva, João da", the way references are written in Portuguese (ABNT) and `nameParts` reads it. */
function particleAfterGiven({ family, given }: AuthorName): AuthorName {
  const [, particle, surname] = LEADING_PARTICLE.exec(family) ?? [];
  return particle ? { family: surname, given: `${given} ${particle}` } : { family, given };
}

/**
 * The name as the publisher sent it to Crossref, which marks every author with a `sequence`; the "family" of an
 * OpenAlex record is only the last word of the name (openAlex.ts), no better than what `nameParts` finds. Null when
 * the fields hold something else, also when the journal swapped them, which a comma after the "given" name tells:
 * "Kim," and "Hyun-Jae" (10.14378/kacs.2017.61.61.15), "Li, MD" and "Tingting" (10.37015/audt). After initials it is
 * only a title: "A., MD".
 */
function sentName(person: { given?: string; family?: string; sequence?: string } | null): AuthorName | null {
  if (!person?.sequence || !person.given || !person.family) return null;
  const [family, given] = [withoutFieldTitles(person.family), withoutFieldTitles(person.given)];
  if (!family || !given || isMisfiledFamily(family) || isEmptyGiven(given, family)) return null;
  return person.given.includes(',') && !SURE_INITIALS.test(given) ? null : particleAfterGiven({ family, given });
}

/** The authors as the database sent them, each one apart, or [] when the record has none that can be read. */
function sourceAuthors(cslJson: unknown): SourceAuthor[] {
  try {
    const record = typeof cslJson === 'string' ? JSON.parse(cslJson) : cslJson;
    const people: unknown = record?.author;
    if (!Array.isArray(people)) return [];
    return people.map((person) => ({
      sent: sentName(person),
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
export function articleAuthorNames(article: AuthoredRecord): string[] {
  const people = article.csl_json ? sourceAuthors(article.csl_json) : [];
  const unedited = people.length > 0 && people.map(({ name }) => name).join(', ') === article.authors;
  if (!unedited) return splitAuthorNames(article.authors);
  return people.flatMap(({ name, givenFirst }) => unbundleNames(name, givenFirst)).filter(Boolean);
}

/**
 * Family and given names of each author of an article, for references. The surname the publisher sent wins over the
 * one read from the text: "Maria Garcia Lopez" is "Garcia Lopez, Maria" only for who knows the name.
 *
 * @example articleAuthors({ authors: 'Souza, Ana; Lima, B.' }) // [{ family: 'Souza', given: 'Ana' }, ...]
 */
export function articleAuthors(article: AuthoredRecord): AuthorName[] {
  const people = article.csl_json ? sourceAuthors(article.csl_json) : [];
  const names = people.map(({ name }) => name);
  // With ";" as "Resetar" writes them in the metadata of the citation (`citationFieldsFromCsl`).
  const asSaved = [names.join(', '), names.join('; '), joinAuthorNames(names)];
  const unedited = asSaved.includes(article.authors ?? '');
  if (!unedited || !people.some(({ sent }) => sent)) return articleAuthorNames(article).map(nameParts);
  return people.flatMap(({ sent, name, givenFirst }) =>
    sent ? [sent] : unbundleNames(name, givenFirst).filter(Boolean).map(nameParts),
  );
}

/**
 * The family name of the first author of an article, or null when there are no authors.
 *
 * @example firstAuthorSurname({ authors: 'Ana Souza, Bruno Lima' }) // 'Souza'
 */
export function firstAuthorSurname(article: AuthoredRecord): string | null {
  return articleAuthors(article)[0]?.family || null;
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
 * @example shortAuthorList({ authors: 'Silva, A.; Costa, B.; Lima, C.; Rocha, D.' }) // 'Silva, A.; Costa, B.; Lima, C.; +1'
 */
export function shortAuthorList(article: AuthoredRecord, visible = 3): string {
  const names = articleAuthorNames(article);
  if (names.length === 0) return 'Autores desconhecidos';
  const hidden = names.length - visible;
  return [...names.slice(0, visible), ...(hidden > 0 ? [`+${hidden}`] : [])].join('; ');
}
