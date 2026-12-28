import { describe, expect, it } from 'vitest';
import {
  articleAuthorNames,
  articleAuthors,
  firstAuthorSurname,
  firstSurname,
  joinAuthorNames,
  nameParts,
  shortAuthorList,
  splitAuthorNames,
} from '../authors';
import { citationFieldsFromCsl } from '../cslMetadata';

describe('splitAuthorNames', () => {
  it.each([
    ['semicolon-separated, family-first', 'Silva, A.; Costa, B.; Mendes, R.', ['Silva, A.', 'Costa, B.', 'Mendes, R.']],
    [
      'comma-separated full names (OpenAlex)',
      'Ana Silva, Bruno Costa, Carla Mendes',
      ['Ana Silva', 'Bruno Costa', 'Carla Mendes'],
    ],
    ['two full names with one comma', 'Ana Silva, Bruno Costa', ['Ana Silva', 'Bruno Costa']],
    ['one family-first name', 'Doe, John', ['Doe, John']],
    [
      'full names with their degrees, which are no pairs',
      'Hiroshi Kunikata, MD, PhD, Koji Nishiguchi, MD, PhD',
      ['Hiroshi Kunikata', 'MD', 'PhD', 'Koji Nishiguchi', 'MD', 'PhD'],
    ],
    [
      'family and initials joined by commas',
      'Webster, PJ, Moore, A. M., Dupont, J.-P.',
      ['Webster, PJ', 'Moore, A. M.', 'Dupont, J.-P.'],
    ],
    [
      'family and given names joined by commas (Arca 463)',
      'Szidarovszky, Tamas, Jono, Maho, Yamanouchi, Kaoru',
      ['Szidarovszky, Tamas', 'Jono, Maho', 'Yamanouchi, Kaoru'],
    ],
    [
      'the same with a surname of two words',
      'Abad, Zahra Shakeri, Del Ser, Javier, Topol, Eric J.',
      ['Abad, Zahra Shakeri', 'Del Ser, Javier', 'Topol, Eric J.'],
    ],
    [
      'full names, two of them of one word',
      'Platão, Ana Silva, Bruno Costa, Sócrates',
      ['Platão', 'Ana Silva', 'Bruno Costa', 'Sócrates'],
    ],
    ['Chinese names, each a full one', '刘晋, 缪波, 胡强, 樊代和', ['刘晋', '缪波', '胡强', '樊代和']],
    ['full names after an empty one', ', Ana Silva', ['Ana Silva']],
    ['an odd list, which cannot be pairs', 'Ana Silva, B, Carla Mendes', ['Ana Silva', 'B', 'Carla Mendes']],
    ['one name', 'Instituto Estadual de Meteorologia', ['Instituto Estadual de Meteorologia']],
    ['empty entries and spaces', ' Silva, A.; ; Costa, B. ;', ['Silva, A.', 'Costa, B.']],
    ['an empty value', '', []],
    ['null', null, []],
  ])('splits %s', (_label, raw, expected) => {
    expect(splitAuthorNames(raw)).toEqual(expected);
  });
});

describe('joinAuthorNames', () => {
  it.each([
    ['full names with commas', ['Ana Silva', 'Bruno Costa'], 'Ana Silva, Bruno Costa'],
    ['with semicolons when a name has a comma', ['Wei, Jason', 'Denny Zhou'], 'Wei, Jason; Denny Zhou'],
    [
      'with semicolons one-word names that look like pairs',
      ['Suharto', 'Sukarno', 'Ramya', 'Priya'],
      'Suharto; Sukarno; Ramya; Priya',
    ],
    ['with semicolons two one-word names', ['蔡雅惠', '邱琬淳'], '蔡雅惠; 邱琬淳'],
    ['nothing', [], ''],
  ])('joins %s', (_label, names, column) => {
    expect(joinAuthorNames(names)).toBe(column);
    expect(splitAuthorNames(column)).toEqual(names);
  });
});

describe('articleAuthorNames', () => {
  const oneAuthor = JSON.stringify({ author: [{ family: 'Dall Pozzo, Bryan Rafael' }] });

  it('keeps whole a name the text alone cannot tell from two (Arca 467)', () => {
    expect(splitAuthorNames('Dall Pozzo, Bryan Rafael')).toHaveLength(2);
    expect(articleAuthorNames({ authors: 'Dall Pozzo, Bryan Rafael', csl_json: oneAuthor })).toEqual([
      'Dall Pozzo, Bryan Rafael',
    ]);
  });

  it('reads given and family names, and literal ones, from a record already parsed', () => {
    const csl_json = { author: [{ given: 'Wei,', family: 'Jason' }, { literal: 'Denny Zhou' }] };

    expect(articleAuthorNames({ authors: 'Wei, Jason, Denny Zhou', csl_json })).toEqual(['Wei, Jason', 'Denny Zhou']);
  });

  it.each([
    [
      'every author inside one name',
      [{ given: 'D. MANJU , M. KOTESWARA RAO , PADMINI', family: 'DEBBARMA' }],
      ['D. MANJU', 'M. KOTESWARA RAO', 'PADMINI DEBBARMA'],
    ],
    [
      'two authors joined by a semicolon',
      [
        { given: 'Vaibhav M Gowda; Siddharth', family: 'Vijay' },
        { given: 'Suhas A', family: 'P' },
      ],
      ['Vaibhav M Gowda', 'Siddharth Vijay', 'Suhas A P'],
    ],
    [
      'several authors inside one name, one of them of a single word',
      [{ given: 'Inayatullah, Nuzhat Hassan, Kevin Joseph', family: 'Borges' }],
      ['Inayatullah', 'Nuzhat Hassan', 'Kevin Joseph Borges'],
    ],
    [
      'several "Family, Initials" inside one name (OpenAlex W7219934448)',
      [{ given: 'RAVAL DHARA, A., DADAWALA, A.I., PATEL,', family: 'M.V.' }],
      ['RAVAL DHARA, A.', 'DADAWALA, A.I.', 'PATEL, M.V.'],
    ],
    [
      'a comma left at the end of a name (OpenAlex W4310027320)',
      [
        { given: 'Mohammed', family: 'AlQarni,' },
        { given: 'Tariq S.', family: 'Nazer' },
      ],
      ['Mohammed AlQarni', 'Tariq S. Nazer'],
    ],
    [
      'a comma left at the start of a name (Crossref 10.55041/isjem07748)',
      [
        { given: 'R.', family: 'Javiprabha' },
        { given: ', C.', family: 'Vignesh' },
      ],
      ['R. Javiprabha', 'C. Vignesh'],
    ],
    [
      'three Chinese names inside one (Crossref 10.69979/3029-2808.24.4.009)',
      [{ given: '盘洪军', family: '麦飞,区可嫦,陈思琪' }],
      ['盘洪军 麦飞', '区可嫦', '陈思琪'],
    ],
    [
      'the degrees of each author (Crossref 10.5693/djo.02.2021.06.001)',
      [
        { given: 'Hiroshi', family: 'Kunikata, MD, PhD' },
        { given: 'Koji M.', family: 'Nishiguchi, M.D., Ph.D' },
      ],
      ['Hiroshi Kunikata', 'Koji M. Nishiguchi'],
    ],
    ['a suffix and a degree', [{ given: 'Frank', family: 'Smith, Jr., MD' }], ['Frank Smith Jr.']],
    [
      'the suffix with the given names (Crossref 10.1086/126761)',
      [
        { given: 'Edward R., Jr.', family: 'Dyer' },
        { given: 'George S., III', family: 'Mumford' },
      ],
      ['Edward R. Dyer Jr.', 'George S. Mumford III'],
    ],
    [
      'what follows a degree (Crossref 10.5055/ajdm.2019.0313, 10.5055/jem.2019.0428, 10.7706/ijeb.v1i1.26)',
      [
        { given: 'Aman Allah', family: 'Zamani, PhD Candidate' },
        { given: 'Tanmay', family: 'Das, PhD Candidate in Civil Engineering' },
        { given: 'Gary', family: 'Jones, BSc (Econ)' },
        { given: 'Jane', family: 'Roe, MD PhD MPH' },
      ],
      ['Aman Allah Zamani', 'Tanmay Das', 'Gary Jones', 'Jane Roe'],
    ],
    [
      'titles that no list has (Crossref 10.5055/jem.0659, 10.5055/jom.2020.0578, 10.5055/jom.2010.0084)',
      [
        { given: 'Howard', family: 'Page, BAA' },
        { given: 'Kazuki', family: 'Aogaki, BPharm' },
        { given: 'Amadeo', family: 'Pesce, PhD, DABCC' },
        { given: 'Viren', family: 'Vasandani, BS Student' },
        { given: 'Shane W.', family: 'Kaski, BS, MD/PhD' },
      ],
      ['Howard Page', 'Kazuki Aogaki', 'Amadeo Pesce', 'Viren Vasandani', 'Shane W. Kaski'],
    ],
    ['a surname after a degree', [{ given: 'John P., PhD', family: 'Smith' }], ['John P., PhD Smith']],
    ['a suffix and a degree with no comma', [{ given: 'Frank', family: 'Smith, Jr. MD' }], ['Frank Smith Jr.']],
    ['degrees in small letters', [{ given: 'Laura', family: 'Mierlak, md, phd' }], ['Laura Mierlak']],
    [
      'a suffix after one given name (Crossref 10.1086/146563)',
      [{ given: 'Albert, III', family: 'Boggess' }],
      ['Albert Boggess III'],
    ],
    [
      'titles of two letters in a row, and one before the comma (Crossref 10.55677/ijmspr/2026-3050-i102, 10.5055/jom.2017.0364)',
      [
        { given: 'Brenda B.', family: 'Policarpio, RN, RM, MN' },
        { given: 'Michael D.', family: 'Kluger MD, MPH' },
      ],
      ['Brenda B. Policarpio', 'Michael D. Kluger'],
    ],
    ['a fourth of the name', [{ given: 'John', family: 'Smith, IV' }], ['John Smith IV']],
    ['two people as pairs inside one name', [{ family: 'Webster, PJ, Moore, AM' }], ['Webster, PJ', 'Moore, AM']],
    ['degrees after family and given names', [{ family: 'Attia, Zachi, MD, PhD' }], ['Attia, Zachi']],
    ['one degree only', [{ given: 'Howard S.', family: 'Smith, MD' }], ['Howard S. Smith']],
    ['a degree after a name in one piece', [{ family: 'Hiroshi Kunikata, MD, PhD' }], ['Hiroshi Kunikata']],
    ['initials that look like a degree', [{ family: 'Moore, MD' }], ['Moore, MD']],
    [
      'such initials after two surnames (Web of Science)',
      [{ family: 'Garcia Lopez, MA' }, { family: 'Webster, PJ' }],
      ['Garcia Lopez, MA', 'Webster, PJ'],
    ],
    [
      'two people, the last one with a degree',
      [{ family: 'Ana Souza, Bruno Lima, MD' }],
      ['Ana Souza', 'Bruno Lima', 'MD'],
    ],
    ['one Japanese name, family first', [{ family: '木村, 好美' }], ['木村, 好美']],
    ['one name with two commas', [{ family: 'Attia, Zachi, I' }], ['Attia, Zachi, I']],
  ])('reads a record with %s', (_label, author: { given?: string; family: string }[], expected) => {
    const authors = author.map(({ given = '', family }) => `${given} ${family}`.trim()).join(', ');

    expect(articleAuthorNames({ authors, csl_json: { author } })).toEqual(expected);
  });

  it('follows the column once it was edited', () => {
    expect(articleAuthorNames({ authors: 'Lima, C.; Costa, B.', csl_json: oneAuthor })).toEqual([
      'Lima, C.',
      'Costa, B.',
    ]);
  });

  it.each([
    ['no record', undefined],
    ['an empty record', '{}'],
    ['a malformed record', '{"author":'],
    ['authors that are not a list', '{"author":"Ana"}'],
    ['a null record', 'null'],
  ])('falls back to the column with %s', (_label, csl_json) => {
    expect(articleAuthorNames({ authors: 'Ana Silva, Bruno Costa', csl_json })).toEqual(['Ana Silva', 'Bruno Costa']);
  });
});

describe('articleAuthors', () => {
  const crossref = (given: string, family: string) => ({ given, family, sequence: 'first', affiliation: [] });
  /** An article as the Crossref search saves it. */
  const saved = (...author: ReturnType<typeof crossref>[]) => ({
    authors: joinAuthorNames(author.map(({ given, family }) => `${given} ${family}`)),
    csl_json: JSON.stringify({ author }),
  });

  it.each([
    ['two surnames', 'Maria', 'Garcia Lopez', { family: 'Garcia Lopez', given: 'Maria' }],
    ['a particle inside the surname', 'Ana', 'Ramos da Silva', { family: 'Ramos da Silva', given: 'Ana' }],
    ['a particle that belongs to the surname', 'Ana', 'El Khayati', { family: 'El Khayati', given: 'Ana' }],
    ['a surname that opens with "St."', 'Ana', 'St. John', { family: 'St. John', given: 'Ana' }],
    ['a degree with the given names', 'A., MD', 'Garcia Lopez', { family: 'Garcia Lopez', given: 'A.' }],
    ['degrees with the surname', 'Howard', 'Garcia Smith, MD, PhD', { family: 'Garcia Smith', given: 'Howard' }],
  ])('uses the surname Crossref sent apart: %s (Arca 594)', (_label, given, family, expected) => {
    expect(articleAuthors(saved(crossref(given, family)))).toEqual([expected]);
  });

  it.each([
    ['João', 'da Silva', { family: 'Silva', given: 'João da' }],
    ['Maria', 'dos Santos Lima', { family: 'Santos Lima', given: 'Maria dos' }],
    ['ANA', 'DE OLIVEIRA', { family: 'OLIVEIRA', given: 'ANA DE' }],
    ['Ana', 'Do Nascimento', { family: 'Nascimento', given: 'Ana Do' }],
    ['Ana', 'e Silva', { family: 'Silva', given: 'Ana e' }],
    ['Ana', 'de la Torre', { family: 'Torre', given: 'Ana de la' }],
    ['Maarten', 'van der Goes', { family: 'Goes', given: 'Maarten van der' }],
  ])('writes the particle that opens the surname after the given names: %s %s', (given, family, expected) => {
    expect(articleAuthors(saved(crossref(given, family)))).toEqual([expected]);
  });

  it.each([
    ['an initial of the given names', 'Pedro', 'P. Bonev', { family: 'Bonev', given: 'Pedro P.' }],
    ['a nickname', 'Ana', '(Bia) Craig', { family: 'Craig', given: 'Ana (Bia)' }],
    ['only a suffix', 'Joseph Kairys', 'Jr.', { family: 'Kairys Jr.', given: 'Joseph' }],
    ['only a suffix that is a word', 'Pedro Lima', 'Neto', { family: 'Lima Neto', given: 'Pedro' }],
    ['the initials, swapped with the surname', 'Baron', 'EM', { family: 'Baron', given: 'E. M.' }],
    ['the whole name after "Dr."', 'Dr.', 'Rashmi Souza', { family: 'Souza', given: 'Dr. Rashmi' }],
    ['the whole name after "Mrs."', 'Mrs.', 'Ana Souza', { family: 'Souza', given: 'Mrs. Ana' }],
    [
      'the whole name after several titles',
      'Assoc. Prof. Dr.',
      'Ana Souza',
      { family: 'Souza', given: 'Assoc. Prof. Dr. Ana' },
    ],
    ['the whole name again (10.55041)', 'Ana Lima', 'Ana  LIMA', { family: 'LIMA', given: 'Ana Lima Ana' }],
    ['the given name again (10.33395)', 'Ana', 'Ana Lima', { family: 'Lima', given: 'Ana Ana' }],
  ])('reads the whole name when the family field holds %s', (_label, given, family, expected) => {
    expect(articleAuthors(saved(crossref(given, family)))).toEqual([expected]);
  });

  it.each([
    ['Li, MD', 'Tingting', 'Li'],
    ['Garcia Lopez,', 'Ana', 'Garcia Lopez'],
    ['Kim,', 'Hyun-Jae', 'Kim'],
    ['Luong Thanh Binh,', 'LLM', 'Binh'],
  ])('does not swap the names when the journal did: %s and %s (10.14378, 10.37015)', (given, family, surname) => {
    expect(articleAuthors(saved(crossref(given, family)))[0].family).toBe(surname);
  });

  it('reads the names itself when the family is only the last word of an OpenAlex name', () => {
    // OpenAlex sends some lists as one name, which this app cuts at the last word.
    const csl_json = { author: [{ given: 'Ana Silva; Bruno', family: 'Costa' }] };

    expect(articleAuthors({ authors: 'Ana Silva; Bruno Costa', csl_json })).toEqual([
      { family: 'Silva', given: 'Ana' },
      { family: 'Costa', given: 'Bruno' },
    ]);
  });

  it('keeps the surnames in both ways the column was saved, with commas and with ";"', () => {
    const people = [crossref('', 'UNESCO'), crossref('Ana', 'Garcia Lopez')];
    const withSemicolons = saved(...people);
    const withCommas = { ...withSemicolons, authors: 'UNESCO, Ana Garcia Lopez' };
    const families = ['UNESCO', 'Garcia Lopez'];

    expect(withSemicolons.authors).toContain(';');
    expect(articleAuthors(withSemicolons).map(({ family }) => family)).toEqual(families);
    expect(articleAuthors(withCommas).map(({ family }) => family)).toEqual(families);
  });

  it('keeps the surnames after the metadata are reset in the citation form (Arca 599)', () => {
    const { csl_json } = saved(crossref('Maria', 'Garcia Lopez'), crossref('Ana', 'Ramos Lima'));
    const { authors } = citationFieldsFromCsl(csl_json);

    expect(articleAuthors({ authors, csl_json }).map(({ family }) => family)).toEqual(['Garcia Lopez', 'Ramos Lima']);
  });

  it('lets an edit of the column win over the record', () => {
    const article = { ...saved(crossref('Maria', 'Garcia Lopez')), authors: 'Lima, Carla' };

    expect(articleAuthors(article)).toEqual([{ family: 'Lima', given: 'Carla' }]);
  });

  it('keeps an author of the same record that has no given names', () => {
    const csl_json = { author: [crossref('Maria', 'Garcia Lopez'), { family: 'UNESCO', sequence: 'additional' }] };

    expect(articleAuthors({ authors: 'Maria Garcia Lopez, UNESCO', csl_json })).toEqual([
      { family: 'Garcia Lopez', given: 'Maria' },
      { family: 'UNESCO', given: '' },
    ]);
  });
});

describe('firstAuthorSurname', () => {
  it('is the surname of the first author, or null without authors', () => {
    expect(firstAuthorSurname({ authors: 'Ana Souza, Bruno Lima' })).toBe('Souza');
    expect(firstAuthorSurname({ authors: '' })).toBeNull();
  });
});

describe('nameParts', () => {
  it.each([
    ['Souza, Ana', 'Souza', 'Ana'],
    ['Ana Souza', 'Souza', 'Ana'],
    ['Mary Jane Watson', 'Watson', 'Mary Jane'],
    ['Cari M. Carpenter', 'Carpenter', 'Cari M.'],
    // The formats of the bases that put the family name first without a comma.
    ['Keever J.', 'Keever', 'J.'],
    ['Almeida R', 'Almeida', 'R.'],
    ['Webster PJ', 'Webster', 'P. J.'],
    ['Agnolin C.A.', 'Agnolin', 'C. A.'],
    ['Silva J. P.', 'Silva', 'J. P.'],
    ['Dupont J.-P.', 'Dupont', 'J.-P.'],
    ['Kim S-H', 'Kim', 'S.-H.'],
    ['Nguyen T-H.', 'Nguyen', 'T.-H.'],
    ['Agnolin C.A', 'Agnolin', 'C. A.'],
    ['Kim S\u2010H', 'Kim', 'S.-H.'],
    // Scopus keeps the "da" of "da Costa" as a small letter among the initials.
    ['Carvalho M.C.d.C.', 'Carvalho', 'M. C. d. C.'],
    ['Ivanov Yu.A.', 'Ivanov', 'Yu. A.'],
    ['Dupont Ch.', 'Dupont', 'Ch.'],
    // Two capitals that also spell a suffix.
    ['Smith JR', 'Smith', 'J. R.'],
    ['King ML Jr', 'King Jr', 'M. L.'],
    ['Smith J. Jr.', 'Smith Jr.', 'J.'],
    ['Smith J. Sr.', 'Smith Sr.', 'J.'],
    ['Smith JA 3rd', 'Smith 3rd', 'J. A.'],
    ['Smith Jr.', 'Jr.', 'Smith'],
    ['Martin Luther King, Jr.', 'King Jr.', 'Martin Luther'],
    ['BERNARD SPENCER, JR.', 'SPENCER JR.', 'BERNARD'],
    ['SILVA SOUZA, JR', 'SILVA SOUZA', 'JR'],
    ['van Berg, JR', 'van Berg', 'JR'],
    ['King, Jr.', 'King', 'Jr.'],
    // "Souza Lima JR" could be J. R. too; a first name, a surname and "Júnior" is the commoner reading.
    ['João Silva JR', 'Silva JR', 'João'],
    ['van der Berg J.', 'van der Berg', 'J.'],
    // Capitals that are a surname, not initials.
    ['WEI LI', 'LI', 'WEI'],
    ['KEEVER J.', 'KEEVER', 'J.'],
    ['Robert Smith II', 'Smith II', 'Robert'],
    ['M. KOTESWARA RAO', 'RAO', 'M. KOTESWARA'],
    ['A. S. M.', 'M.', 'A. S.'],
    // "Júnior" is not a surname on its own.
    ['João Silva Júnior', 'Silva Júnior', 'João'],
    ['Celso Duarte Carvalho Filho', 'Carvalho Filho', 'Celso Duarte'],
    ['Pedro Neto', 'Neto', 'Pedro'],
    // ... unless what comes before it is an initial: then it is the only surname there is.
    ['Maria C. Neto', 'Neto', 'Maria C.'],
    ['Brenno A D Neto', 'Neto', 'Brenno A D'],
    ['Osmindo R P Júnior', 'Júnior', 'Osmindo R P'],
    ['L C Sobrinho', 'Sobrinho', 'L C'],
    ['da Silva JR', 'da Silva', 'J. R.'],
    ['Platão', 'Platão', ''],
  ])('reads %s', (name, family, given) => {
    expect(nameParts(name)).toEqual({ family, given });
  });
});

describe('firstSurname', () => {
  it.each([
    ['Ana Souza; Bruno Lima', 'Souza'],
    ['Casper Hansen, Christian Hansen', 'Hansen'],
    ['Almeida, R.; Tavares, C.', 'Almeida'],
    ['Szidarovszky, Tamas, Jono, Maho', 'Szidarovszky'],
    ['', null],
    [null, null],
  ])('of %s', (authors, surname) => {
    expect(firstSurname(authors)).toBe(surname);
  });
});

describe('shortAuthorList', () => {
  it('shows an author the base sent in one piece as one person (Arca 589)', () => {
    const article = {
      authors: 'Garcia Lopez, Maria Clara',
      csl_json: { author: [{ literal: 'Garcia Lopez, Maria Clara' }] },
    };

    expect(shortAuthorList(article)).toBe('Garcia Lopez, Maria Clara');
  });

  it('keeps the first three authors and counts the rest', () => {
    expect(shortAuthorList({ authors: 'Silva, A.; Costa, B.; Lima, C.; Rocha, D.' })).toBe(
      'Silva, A.; Costa, B.; Lima, C.; +1',
    );
    expect(shortAuthorList({ authors: 'Silva, A.; Costa, B.' })).toBe('Silva, A.; Costa, B.');
  });

  it('says when there are no authors', () => {
    expect(shortAuthorList({ authors: null })).toBe('Autores desconhecidos');
  });
});
