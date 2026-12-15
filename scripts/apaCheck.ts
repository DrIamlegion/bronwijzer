/**
 * Controle van de APA-opmaak in src/lib/apa.ts.
 *
 *   npm run check:apa
 *
 * Elke regel noemt de functie, de invoer en de verwachting. Zo blijft zichtbaar
 * of sorteren, jaarletters, et al., z.d., cursieve titels en placeholders nog
 * werken zoals de app ze gebruikt.
 */
import {
  addYearLetters,
  authorBlock,
  authorField,
  citeFromPlain,
  clean,
  endDot,
  inTextNames,
  italic,
  nlConsultDate,
  pageLabel,
  parseAuthors,
  referenceListHtml,
  runs,
  runsToHtml,
  sampleCitation,
  sortKeyOf,
  yearLabel,
} from '../src/lib/apa';
import { checkEntry } from '../src/lib/entryCheck';
import { analyse } from '../src/lib/analyze';
import { importData, parseApaLine, parseBibtex, parseRis } from '../src/lib/import';
import type { ListEntry } from '../src/lib/types';

let problems = 0;

function problem(message: string) {
  problems += 1;
  console.log(`  FOUT: ${message}`);
}

function equal(name: string, actual: string, expected: string) {
  const ok = actual === expected;
  console.log(`${ok ? 'goed' : 'FOUT'}: ${name}`);
  if (!ok) {
    console.log(`  kreeg:     ${JSON.stringify(actual)}`);
    console.log(`  verwacht:  ${JSON.stringify(expected)}`);
    problem(name);
  }
}

function check(name: string, ok: boolean, detail?: string) {
  console.log(`${ok ? 'goed' : 'FOUT'}: ${name}`);
  if (!ok) problem(`${name}${detail ? ` — ${detail}` : ''}`);
}

function entry(
  plain: string,
  sortKey: string,
  italicTitle?: string,
  origin = 'controle',
): ListEntry {
  if (!italicTitle) {
    return { id: plain, runs: runs(plain), plain, sortKey, origin };
  }
  const at = plain.indexOf(italicTitle);
  return {
    id: plain,
    runs: runs(plain.slice(0, at), italic(italicTitle), plain.slice(at + italicTitle.length)),
    plain,
    sortKey,
    origin,
  };
}

console.log('Controle van de APA-opmaak.\n');

/* ------------------------------- Sorteren -------------------------------- */

const collator = new Intl.Collator('nl', { sensitivity: 'base' });
const sorted = ['Jansen', 'De Vries', 'Bakker', 'Centraal Bureau voor de Statistiek']
  .sort((a, b) => collator.compare(a, b))
  .join(' | ');
equal(
  'sortering op achternaam en organisatie (De Vries onder de D)',
  sorted,
  'Bakker | Centraal Bureau voor de Statistiek | De Vries | Jansen',
);

equal('sorteersleutel van een auteur', sortKeyOf(parseAuthors('De Vries, J.'), 'Titel'), 'De Vries');
equal(
  'sorteersleutel van een organisatie',
  sortKeyOf([], 'Centraal Bureau voor de Statistiek'),
  'Centraal Bureau voor de Statistiek',
);

/* ------------------------------- Auteurs ---------------------------------- */

equal('twee auteurs scheiden met een puntkomma', parseAuthors('De Vries, J.; Jansen, P.').length + '', '2');
equal('achternaam blijft heel', parseAuthors('De Vries, J.').map((a) => a.surname).join('; '), 'De Vries');
equal('voorletters krijgen punten en spaties', parseAuthors('Jansen, J.P.').map((a) => a.initials).join('; '), 'J. P.');
equal('auteursblok met twee auteurs', authorBlock(parseAuthors('Jansen, J.; De Vries, P.')), 'Jansen, J., & De Vries, P.');
equal(
  'ampersand voor de laatste van drie auteurs',
  authorBlock(parseAuthors('Jansen, J.; De Vries, P.; Bakker, T.')),
  'Jansen, J., De Vries, P., & Bakker, T.',
);
equal('et al. bij drie auteurs', inTextNames(parseAuthors('Jansen, J.; De Vries, P.; Bakker, T.')), 'Jansen et al.');
equal(
  'et al. bij vier auteurs',
  inTextNames(parseAuthors('Jansen, J.; De Vries, P.; Bakker, T.; Smit, R.')),
  'Jansen et al.',
);
equal('twee auteurs met & tussen haakjes', inTextNames(parseAuthors('Jansen, J.; De Vries, P.')), 'Jansen & De Vries');
equal(
  'twee auteurs met “en” in de lopende zin',
  inTextNames(parseAuthors('Jansen, J.; De Vries, P.'), true),
  'Jansen en De Vries',
);
equal('een auteur zonder voorletters', authorBlock(parseAuthors('Jansen')), 'Jansen');
equal('auteursveld met placeholder', authorField('Jansen & De Vries'), 'Jansen, [voorletters]; De Vries, [voorletters]');

/* ---------------------------- Jaar en datum ------------------------------- */

equal('geen jaar wordt z.d.', yearLabel(''), 'z.d.');
equal('jaar blijft jaar', yearLabel(' 2025 '), '2025');
equal('raadpleegdatum met dag', nlConsultDate('2026-12-09'), '9 december 2026');
equal('raadpleegdatum met alleen maand', nlConsultDate('2026-12'), 'december 2026');

/* ------------------------------ Jaarletters ------------------------------- */

const yearEntries = [
  entry('Jansen, J. (2025). Tweede stuk over zorg. Boom.', 'Jansen'),
  entry('Jansen, J. (2025). Eerste stuk over zorg. Boom.', 'Jansen'),
];
const lettered = addYearLetters(yearEntries);
equal(
  'jaarletters a en b op titelvolgorde',
  lettered.map((item) => (item.plain.includes('2025a') ? 'a' : 'b')).join(''),
  'ba',
);
check(
  'jaarletter staat ook in de runs',
  lettered.every((item) => item.runs.map((part) => part.text).join('') === item.plain),
);

const oneYear = addYearLetters([entry('Jansen, J. (2025). Eerste stuk. Boom.', 'Jansen')]);
equal('een bron in een jaar krijgt geen letter', oneYear[0].plain, 'Jansen, J. (2025). Eerste stuk. Boom.');

const differentYears = addYearLetters([
  entry('Jansen, J. (2024). Eerste stuk. Boom.', 'Jansen'),
  entry('Jansen, J. (2025). Tweede stuk. Boom.', 'Jansen'),
]);
check(
  'verschillende jaren krijgen geen letter',
  differentYears.every((item) => !/20\d{2}[ab]/.test(item.plain)),
);

const otherAuthor = addYearLetters([
  entry('Jansen, J. (2025). Eerste stuk. Boom.', 'Jansen'),
  entry('Bakker, T. (2025). Tweede stuk. Boom.', 'Bakker'),
]);
check(
  'verschillende auteurs krijgen geen letter',
  otherAuthor.every((item) => !/20\d{2}[ab]/.test(item.plain)),
);

const noDateEntries = addYearLetters([
  entry('Jansen, J. (z.d.). Tweede stuk. Boom.', 'Jansen'),
  entry('Jansen, J. (z.d.). Eerste stuk. Boom.', 'Jansen'),
]);
const noDateFirst = noDateEntries.find((item) => item.plain.includes('Eerste stuk'));
const noDateSecond = noDateEntries.find((item) => item.plain.includes('Tweede stuk'));
check(
  'twee bronnen zonder datum krijgen z.d.-a en z.d.-b',
  Boolean(noDateFirst?.plain.includes('(z.d.-a)') && noDateSecond?.plain.includes('(z.d.-b)')),
  noDateEntries.map((item) => item.plain).join(' | '),
);
check(
  'z.d. krijgt een koppelteken, geen z.d.a',
  !noDateEntries.some((item) => /\(z\.d\.[ab]\)/.test(item.plain)),
);
check(
  'de letter staat ook in de runs van z.d.',
  noDateEntries.every((item) => item.runs.map((part) => part.text).join('') === item.plain),
);
const noDateEntry = entry('Jansen, J. (z.d.-a). Eerste stuk. Boom.', 'Jansen');
check('z.d.-a is een geldig jaar voor checkEntry', checkEntry(noDateEntry).ok);

const withItalic = entry('Jansen, J. (2025). Eerste stuk. Boom.', 'Jansen', 'Eerste stuk');
const italicLettered = addYearLetters([withItalic, entry('Jansen, J. (2025). Tweede stuk. Boom.', 'Jansen', 'Tweede stuk')]);
check(
  'cursieve titel blijft cursief na de letter',
  italicLettered.some((item) => item.runs.some((part) => part.italic && part.text.includes('Eerste stuk'))),
);

/* ------------------------- z.d. en placeholders --------------------------- */

const empty = sampleCitation({ author: '', year: '', title: '', page: '' });
equal(
  'lege bron houdt placeholders',
  empty.reference.map((part) => part.text).join(''),
  '[Auteur]. (z.d.). [Titel van de bron]. [Uitgever].',
);
check(
  'titel met placeholder staat cursief',
  empty.reference.some((part) => part.italic && part.text === '[Titel van de bron]'),
);
equal('z.d. in de verwijzing', empty.parenthetical, '([Auteur], z.d., [Paginanummer])');
equal('paginanummer als placeholder', pageLabel(''), '[Paginanummer]');
equal('paginabereik krijgt pp. en een streepje', pageLabel('12-14'), 'pp. 12–14');
equal('een pagina krijgt p.', pageLabel('7'), 'p. 7');
equal('een paragraaf krijgt par.', pageLabel('par 2'), 'par. 2');
equal(
  'paragraaf in de verwijzing',
  sampleCitation({ author: 'Jansen, J.', year: '2025', title: 'Titel', page: 'par. 1' })
    .parenthetical,
  '(Jansen, 2025, par. 1)',
);

const filled = sampleCitation({
  author: 'De Vries, J.; Jansen, P.',
  year: '2025',
  title: 'Samenwerken in de zorg',
  page: '42',
});
equal('verwijzing met pagina', filled.parenthetical, '(De Vries & Jansen, 2025, p. 42)');
equal(
  'lopende zin met pagina',
  filled.narrative,
  'Volgens De Vries en Jansen (2025, p. 42)',
);
equal(
  'cursieve titel in de lijstregel',
  filled.reference.map((part) => (part.italic ? `_${part.text}_` : part.text)).join(''),
  'De Vries, J., & Jansen, P. (2025). _Samenwerken in de zorg_. [Uitgever].',
);
equal('sorteersleutel van de bron', filled.sortKey, 'De Vries');

const manyAuthors = sampleCitation({
  author: 'Jansen, J.; De Vries, P.; Bakker, T.',
  year: '2024',
  title: 'Handboek',
  page: '',
});
equal('et al. in de bronverwijzing', manyAuthors.parenthetical, '(Jansen et al., 2024, [Paginanummer])');

/* ------------------------------- Opmaak ---------------------------------- */

const html = runsToHtml(runs('Titel: ', italic('Het boek'), '.'));
equal('cursief wordt <em> in de opmaak', html, 'Titel: <em>Het boek</em>.');
const listHtml = referenceListHtml([{ runs: runs('Jansen, J. (2025). ', italic('Titel'), '.') }]);
check('lijst heeft een hanging indent', listHtml.includes('text-indent:-24pt'));
check('lijst houdt de cursieve titel', listHtml.includes('<em>Titel</em>'));
check('lijst is een lijst', listHtml.startsWith('<ul') && listHtml.endsWith('</ul>'));
equal('lege ruimte wordt één spatie', clean('  Samen   werken  '), 'Samen werken');
equal('punt wordt toegevoegd', endDot('Titel'), 'Titel.');
equal('vraagteken blijft staan', endDot('Wat is dit?'), 'Wat is dit?');

/* ------------------------------- Bestaande regel -------------------------- */

const existing = citeFromPlain('De Vries, J., & Jansen, P. (2024). Samenwerken aan beleid. Boom.');
equal('auteur uit een bestaande regel', existing.author, 'De Vries, J.; Jansen, P.');
equal('jaar uit een bestaande regel', existing.year, '2024');
const noDate = citeFromPlain('Jansen, J. (z.d.). Samenwerken aan beleid. Boom.');
equal('z.d. uit een bestaande regel', noDate.year, 'z.d.');

/* ----------------------- Blokcitaat en punt vóór bron --------------------- */

const fortyWords = Array.from({ length: 40 }, (_, index) => `woord${index + 1}`).join(' ');
const thirtyNineWords = Array.from({ length: 39 }, (_, index) => `woord${index + 1}`).join(' ');
const longQuote = analyse(`“${fortyWords}” (Jansen, 2020).`);
check(
  'citaat van 40 woorden krijgt de blokcitaat-tip',
  longQuote.advices.some((advice) => advice.blockQuote === true),
  JSON.stringify(longQuote.advices.map((advice) => advice.kind)),
);
const shortQuote = analyse(`“${thirtyNineWords}” (Jansen, 2020).`);
check(
  'citaat van 39 woorden krijgt geen blokcitaat-tip',
  !shortQuote.advices.some((advice) => advice.blockQuote),
);

const periodText =
  'De school is verantwoordelijk voor de begeleiding van studenten. (Jansen, 2021)';
const periodAdvices = analyse(periodText).advices;
check(
  'punt vóór de haakjes geeft een melding',
  periodAdvices.some((advice) => advice.kind === 'period'),
  JSON.stringify(periodAdvices.map((advice) => advice.kind)),
);
const goodPeriod = analyse(
  'De school is verantwoordelijk voor de begeleiding van studenten (Jansen, 2021).',
).advices;
check(
  'punt na de haakjes geeft geen melding',
  !goodPeriod.some((advice) => advice.kind === 'period'),
  JSON.stringify(goodPeriod.map((advice) => advice.kind)),
);

const enInside = analyse('Dit blijkt uit onderzoek (Jansen en De Vries, 2021).').advices;
check(
  '“en” tussen haakjes geeft een melding',
  enInside.some((advice) => advice.kind === 'enInside'),
  JSON.stringify(enInside.map((advice) => advice.kind)),
);
const enOutside = analyse('Jansen en De Vries (2021) schrijven dit.').advices;
check(
  '“en” in de lopende tekst geeft geen melding',
  !enOutside.some((advice) => advice.kind === 'enInside'),
  JSON.stringify(enOutside.map((advice) => advice.kind)),
);

const firstNames = analyse(
  'Dit blijkt uit eerder onderzoek (Jan Pieter van Oudenhoven, 2019).',
).advices;
check(
  'voornamen in de verwijzing geven een melding',
  firstNames.some((advice) => advice.kind === 'firstnames'),
  JSON.stringify(firstNames.map((advice) => advice.kind)),
);
const surnameOnly = analyse('Dit blijkt uit eerder onderzoek (Van Oudenhoven, 2019).').advices;
check(
  'alleen de achternaam geeft geen melding',
  !surnameOnly.some((advice) => advice.kind === 'firstnames'),
  JSON.stringify(surnameOnly.map((advice) => advice.kind)),
);
const particleSurname = analyse('Dit blijkt uit eerder onderzoek (Van der Zee, 2019).').advices;
check(
  '“Van der Zee” telt niet als voornaam',
  !particleSurname.some((advice) => advice.kind === 'firstnames'),
  JSON.stringify(particleSurname.map((advice) => advice.kind)),
);

const noYear = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Van Oudenhoven & Van der Zee).',
).advices;
check(
  'verwijzing zonder jaar geeft een melding',
  noYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(noYear.map((advice) => advice.kind)),
);
const withYear = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Van Oudenhoven & Van der Zee, 2019).',
).advices;
check(
  'verwijzing met jaar geeft geen melding over het jaar',
  !withYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(withYear.map((advice) => advice.kind)),
);
const noYearWithZd = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Van Oudenhoven & Van der Zee, z.d.).',
).advices;
check(
  'z.d. geeft geen melding over het jaar',
  !noYearWithZd.some((advice) => advice.kind === 'year'),
  JSON.stringify(noYearWithZd.map((advice) => advice.kind)),
);

const oneAuthorNoYear = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Jansen).',
).advices;
check(
  'verwijzing met één auteur zonder jaar geeft een melding',
  oneAuthorNoYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(oneAuthorNoYear.map((advice) => advice.kind)),
);
const oneAuthorWithYear = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Jansen, 2019).',
).advices;
check(
  'verwijzing met één auteur en jaar geeft geen melding over het jaar',
  !oneAuthorWithYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(oneAuthorWithYear.map((advice) => advice.kind)),
);
const oneAuthorWithZd = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Jansen, z.d.).',
).advices;
check(
  'verwijzing met één auteur en z.d. geeft geen melding over het jaar',
  !oneAuthorWithZd.some((advice) => advice.kind === 'year'),
  JSON.stringify(oneAuthorWithZd.map((advice) => advice.kind)),
);
const particleNoYear = analyse(
  'Uit het boek blijkt dat samenwerken helpt (Van der Zee).',
).advices;
check(
  'verwijzing met achternaam en tussenvoegsel zonder jaar geeft een melding',
  particleNoYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(particleNoYear.map((advice) => advice.kind)),
);
const abbreviationNoYear = analyse(
  'De studenten werken samen in projectgroepen (EHV).',
).advices;
check(
  'afkorting tussen haakjes geeft geen melding over het jaar',
  !abbreviationNoYear.some((advice) => advice.kind === 'year'),
  JSON.stringify(abbreviationNoYear.map((advice) => advice.kind)),
);

/* ------------------------- Controle per lijstregel ----------------------- */

function problemsOf(plain: string, origin: string): string[] {
  return checkEntry(entry(plain, 'X', undefined, origin)).problems;
}

function mentions(list: string[], part: string): boolean {
  return list.some((item) => item.includes(part));
}

const bareWeb = problemsOf(
  'Jansen, J. (2024). Een titel. Een site. www.example.nl',
  'Webpagina met auteur',
);
check('web zonder https krijgt de melding over de URL', mentions(bareWeb, 'niet volledig'), JSON.stringify(bareWeb));
check('web zonder https zegt niet dat de URL ontbreekt', !mentions(bareWeb, 'URL ontbreekt'), JSON.stringify(bareWeb));

const fullWeb = problemsOf(
  'Jansen, J. (2024). Een titel. Een site. https://www.example.nl',
  'Webpagina met auteur',
);
check('web met https is compleet', fullWeb.length === 0, JSON.stringify(fullWeb));

const newsNoUrl = problemsOf(
  'Van Dijk, M. (2024, 3 mei). Steeds meer jongeren nemen een tussenjaar. de Volkskrant.',
  'Online krantenartikel',
);
check('krantenartikel zonder URL mist de URL', mentions(newsNoUrl, 'URL ontbreekt'), JSON.stringify(newsNoUrl));

const newsBareUrl = problemsOf(
  'Van Dijk, M. (2024, 3 mei). Steeds meer jongeren nemen een tussenjaar. de Volkskrant. www.volkskrant.nl/artikel',
  'Online krantenartikel',
);
check('krantenartikel zonder https krijgt de melding over de URL', mentions(newsBareUrl, 'niet volledig'), JSON.stringify(newsBareUrl));

const apa6Line = problemsOf(
  'Jansen, J. (2024). Een titel. https://www.example.nl Opgehaald van https://www.example.nl',
  'Webpagina met auteur',
);
check(
  '“Opgehaald van” krijgt een APA 6-melding',
  mentions(apa6Line, 'Opgehaald van'),
  JSON.stringify(apa6Line),
);

const bookNoDot = problemsOf('Jansen, J. (2025). Samenwerken aan beleid Boom.', 'Boek met 1 auteur');
check('boek zonder punt na de titel krijgt de juiste melding', mentions(bookNoDot, 'Punt na de titel ontbreekt'), JSON.stringify(bookNoDot));

const bookNoPublisher = problemsOf('Jansen, J. (2025). Samenwerken aan beleid.', 'Boek met 1 auteur');
check('boek zonder uitgever mist de uitgever', mentions(bookNoPublisher, 'Uitgever ontbreekt'), JSON.stringify(bookNoPublisher));

const bookOk = problemsOf('Jansen, J. (2025). Samenwerken aan beleid. Boom.', 'Boek met 1 auteur');
check('boek met uitgever is compleet', bookOk.length === 0, JSON.stringify(bookOk));

const journalOk = problemsOf(
  'De Vries, J., & Jansen, P. (2020). Digitale vaardigheden van ouderen. Tijdschrift voor Gerontologie en Geriatrie, 30(5), 12–13. https://doi.org/10.1007/s41189-020-0382-8',
  'Tijdschriftartikel (met DOI)',
);
check('tijdschriftartikel is compleet', journalOk.length === 0, JSON.stringify(journalOk));

const journalNoName = problemsOf(
  'De Vries, J. (2020). Titel van het artikel. https://doi.org/10.1007/s41189-020-0382-8',
  'Tijdschriftartikel (met DOI)',
);
check('tijdschriftartikel zonder naam mist het tijdschrift', mentions(journalNoName, 'Tijdschriftnaam ontbreekt'), JSON.stringify(journalNoName));

const noConsult = problemsOf(
  'Milieu Centraal. (z.d.). Veelgestelde vragen. https://www.milieucentraal.nl/afval-scheiden',
  'Webpagina zonder datum',
);
check('webpagina met z.d. mist de raadpleegdatum', mentions(noConsult, 'Raadpleegdatum ontbreekt'), JSON.stringify(noConsult));

const video = problemsOf(
  'NOS op 3. (2023, 14 september). Wat is de Omgevingswet? [Video]. YouTube. https://www.youtube.com/watch?v=abc123',
  'YouTube-video',
);
check('“Video” tussen blokhaken is geen placeholder', video.length === 0, JSON.stringify(video));

const chapterOk = problemsOf(
  'Smit, A. (2022). Cultuur en identiteit. In Jansen, P. & De Vries, J. (Red.), Handboek sociologie (pp. 145–168). Boom.',
  'Hoofdstuk uit een verzamelbundel',
);
check('hoofdstuk uit een bundel is compleet', chapterOk.length === 0, JSON.stringify(chapterOk));

/* ------------------------- Import: RIS en BibTeX -------------------------- */

const RIS_JOURNAL = `TY  - JOUR
AU  - Jansen, Jan
AU  - De Vries, Piet
TI  - Digitale vaardigheden van ouderen
JO  - Tijdschrift voor Gerontologie en Geriatrie
PY  - 2020
VL  - 30
IS  - 5
SP  - 12
EP  - 13
DO  - 10.1007/s41189-020-0382-8
ER  -`;

const BIB_JOURNAL = `@article{jansen2020,
  author = {Jansen, Jan and de Vries, Piet},
  title = {Digitale vaardigheden van ouderen},
  journal = {Tijdschrift voor Gerontologie en Geriatrie},
  year = {2020},
  volume = {30},
  number = {5},
  pages = {12--13},
  doi = {10.1007/s41189-020-0382-8}
}`;

const BIB_BOOK = `@book{boek2020,
  author = {Jansen, Jan and De Vries, Piet and Bakker, T.},
  title = {Handboek organisatiekunde},
  year = {2020},
  publisher = {Pearson}
}`;

const BIB_CHAPTER = `@incollection{hoofdstuk2022,
  author = {Smit, Ans},
  title = {Cultuur en identiteit},
  booktitle = {Handboek sociologie},
  editor = {Jansen, Peter and De Vries, Joost},
  year = {2022},
  pages = {145--168},
  publisher = {Boom}
}`;

const APA_JOURNAL =
  'Jansen, J., & De Vries, P. (2020). Digitale vaardigheden van ouderen. Tijdschrift voor Gerontologie en Geriatrie, 30(5), 12–13. https://doi.org/10.1007/s41189-020-0382-8';
const JOURNAL_REF =
  'Jansen, J., & De Vries, P. (2020). Digitale vaardigheden van ouderen. Tijdschrift voor Gerontologie en Geriatrie, 30(5), 12–13. https://doi.org/10.1007/s41189-020-0382-8';

function importedPlain(item: ReturnType<typeof parseRis>[number]): string {
  return importData(item).runs.map((part) => part.text).join('');
}

const risJournal = parseRis(RIS_JOURNAL)[0];
check('RIS leest één record', Boolean(risJournal));
if (risJournal) {
  equal('RIS-artikel wordt een APA-tijdschriftregel', importedPlain(risJournal), JOURNAL_REF);
  const data = importData(risJournal);
  check(
    'RIS zet de tijdschriftnaam cursief',
    data.runs.some((part) => part.italic && part.text.startsWith('Tijdschrift voor')),
  );
  check('RIS kiest het juiste brontype', data.origin.includes('Tijdschriftartikel'));
  check(
    'RIS-regel is compleet volgens checkEntry',
    checkEntry({ id: 'ris', runs: data.runs, plain: importedPlain(risJournal), sortKey: data.sortKey, origin: data.origin }).ok,
  );
}

const bibJournal = parseBibtex(BIB_JOURNAL)[0];
check('BibTeX leest één record', Boolean(bibJournal));
if (bibJournal) {
  equal('BibTeX-artikel wordt dezelfde APA-regel', importedPlain(bibJournal), JOURNAL_REF);
}

const bibBook = parseBibtex(BIB_BOOK)[0];
if (bibBook) {
  equal(
    'BibTeX-boek met drie auteurs',
    importedPlain(bibBook),
    'Jansen, J., De Vries, P., & Bakker, T. (2020). Handboek organisatiekunde. Pearson.',
  );
  check('BibTeX-boek heet een boek', importData(bibBook).origin.includes('Boek met 3'));
} else {
  problem('BibTeX-boek werd niet gelezen');
}

const bibChapter = parseBibtex(BIB_CHAPTER)[0];
if (bibChapter) {
  equal(
    'BibTeX-hoofdstuk met redacteuren',
    importedPlain(bibChapter),
    'Smit, A. (2022). Cultuur en identiteit. In P. Jansen & J. De Vries (Red.), Handboek sociologie (pp. 145–168). Boom.',
  );
} else {
  problem('BibTeX-hoofdstuk werd niet gelezen');
}

const apaJournal = parseApaLine(APA_JOURNAL);
if (apaJournal) {
  equal('APA-regel wordt opnieuw opgemaakt', importedPlain(apaJournal), JOURNAL_REF);
} else {
  problem('APA-regel werd niet gelezen');
}

check('APA-regel zonder jaar wordt geweigerd', parseApaLine('Jansen, J. Zonder jaar. Boom.') === null);

const risNoPublisher = parseRis(`TY  - BOOK
AU  - Jansen, Jan
TI  - Samenwerken aan beleid
PY  - 2025
ER  -`)[0];
if (risNoPublisher) {
  const data = importData(risNoPublisher);
  const plain = data.runs.map((part) => part.text).join('');
  const result = checkEntry({
    id: 'ris-geen-uitgever',
    runs: data.runs,
    plain,
    sortKey: data.sortKey,
    origin: data.origin,
  });
  check('import zonder uitgever krijgt de melding', mentions(result.problems, 'Uitgever ontbreekt'), JSON.stringify(result.problems));
} else {
  problem('RIS-boek zonder uitgever werd niet gelezen');
}

console.log(problems === 0 ? '\nAlles goed.' : `\n${problems} probleem(en) gevonden.`);
process.exitCode = problems === 0 ? 0 : 1;
