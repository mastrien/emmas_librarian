import { describe, expect, it } from 'vitest';
import { firstSurname, nameParts, shortAuthorList, splitAuthorNames } from '../authors';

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
      'family and initials joined by commas',
      'Webster, PJ, Moore, A. M., Dupont, J.-P.',
      ['Webster, PJ', 'Moore, A. M.', 'Dupont, J.-P.'],
    ],
    ['an odd list, which cannot be pairs', 'Ana Silva, B, Carla Mendes', ['Ana Silva', 'B', 'Carla Mendes']],
    ['one name', 'Instituto Estadual de Meteorologia', ['Instituto Estadual de Meteorologia']],
    ['empty entries and spaces', ' Silva, A.; ; Costa, B. ;', ['Silva, A.', 'Costa, B.']],
    ['an empty value', '', []],
    ['null', null, []],
  ])('splits %s', (_label, raw, expected) => {
    expect(splitAuthorNames(raw)).toEqual(expected);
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
  it('keeps the first three authors and counts the rest', () => {
    expect(shortAuthorList('Silva, A.; Costa, B.; Lima, C.; Rocha, D.')).toBe('Silva, A.; Costa, B.; Lima, C.; +1');
    expect(shortAuthorList('Silva, A.; Costa, B.')).toBe('Silva, A.; Costa, B.');
  });

  it('says when there are no authors', () => {
    expect(shortAuthorList(null)).toBe('Autores desconhecidos');
  });
});
