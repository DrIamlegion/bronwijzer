import {
  authorBlock,
  authorBlockDot,
  clean,
  editionLabel,
  editorList,
  endDot,
  inTextNames,
  italic,
  nlConsultDate,
  nlDate,
  pageLabel,
  parseAuthors,
  runs,
  sortKeyOf,
  todayNl,
  todayIso,
  yearLabel,
} from './apa';
import type { BuildResult, SourceType } from './types';

const value = (values: Record<string, string>, key: string) => clean(values[key]);

function parenthetical(authorRaw: string, yearRaw: string): string {
  return `(${inTextNames(parseAuthors(authorRaw))}, ${yearLabel(yearRaw)})`;
}

function narrative(authorRaw: string, yearRaw: string): string {
  return `Volgens ${inTextNames(parseAuthors(authorRaw), true)} (${yearLabel(yearRaw)})`;
}

function citeName(authorRaw: string, title: string, narrative = false): string {
  const authors = parseAuthors(authorRaw);
  if (authors.length === 0) return `"${title}"`;
  return inTextNames(authors, narrative);
}

function quoteBlock(authorRaw: string, yearRaw: string, pageRaw?: string): BuildResult['quote'] {
  const page = clean(pageRaw);
  if (!page) return undefined;
  return {
    label: 'Letterlijk citaat met paginanummer',
    text: `"Je letterlijke citaat" ${parenthetical(authorRaw, yearRaw).replace(
      /\)$/,
      `, ${pageLabel(page)})`,
    )}`,
  };
}

/* ------------------------------- Internet ------------------------------- */

const webAuthor: SourceType = {
  id: 'web-author',
  group: 'Internet',
  name: 'Webpagina met auteur',
  blurb: 'Een webpagina met een persoon als auteur.',
  fields: [
    {
      key: 'author',
      label: 'Auteur',
      placeholder: 'De Vries, J.',
      hint: 'Achternaam, voorletters. Meerdere auteurs? Scheid met een puntkomma (;).',
    },
    { key: 'year', label: 'Jaar', placeholder: '2024' },
    {
      key: 'title',
      label: 'Titel van de webpagina',
      placeholder: 'Zo werkt de Omgevingswet',
      full: true,
    },
    { key: 'site', label: 'Naam van de website', placeholder: 'Rijksoverheid' },
    { key: 'url', label: 'URL', placeholder: 'https://www.example.nl/artikel', full: true },
  ],
  example: {
    author: 'De Vries, J.',
    year: '2024',
    title: 'Zo werkt de Omgevingswet',
    site: 'Rijksoverheid',
    url: 'https://www.rijksoverheid.nl/onderwerpen/omgevingswet',
  },
  build(values) {
    const author = value(values, 'author');
    const year = yearLabel(values.year);
    const title = value(values, 'title') || '[Titel van de webpagina]';
    const site = value(values, 'site');
    const url = value(values, 'url') || '[URL]';
    const authors = parseAuthors(author);
    const sitePart = site && site !== authors[0]?.surname ? `${site}. ` : '';
    return {
      parenthetical: parenthetical(author, year),
      narrative: narrative(author, year),
      sortKey: sortKeyOf(authors, title),
      reference: author
        ? runs(`${authorBlockDot(authors)} (${year}). `, italic(title), `. ${sitePart}${url}`)
        : runs(italic(title), `. (${year}). ${sitePart}${url}`),
      note: 'Geen datum op de pagina? Gebruik (z.d.) en voeg een raadpleegdatum toe.',
    };
  },
};

const webOrg: SourceType = {
  id: 'web-org',
  group: 'Internet',
  name: 'Website van een organisatie',
  blurb: 'De organisatie zelf is de auteur van de pagina.',
  fields: [
    {
      key: 'author',
      label: 'Naam van de organisatie',
      placeholder: 'Rijksinstituut voor Volksgezondheid en Milieu',
      full: true,
    },
    { key: 'year', label: 'Jaar', placeholder: '2023' },
    { key: 'title', label: 'Titel van de webpagina', placeholder: 'Gezondheid en welzijn', full: true },
    { key: 'url', label: 'URL', placeholder: 'https://www.example.nl/pagina', full: true },
  ],
  example: {
    author: 'Rijksinstituut voor Volksgezondheid en Milieu',
    year: '2023',
    title: 'Gezondheid en welzijn in Nederland',
    url: 'https://www.rivm.nl/gezondheid-en-welzijn',
  },
  build(values) {
    const author = value(values, 'author');
    const year = yearLabel(values.year);
    const title = value(values, 'title') || '[Titel van de webpagina]';
    const url = value(values, 'url') || '[URL]';
    const authors = parseAuthors(author);
    return {
      parenthetical: parenthetical(author, year),
      narrative: narrative(author, year),
      sortKey: sortKeyOf(authors, title),
      reference: author
        ? runs(`${authorBlockDot(authors)} (${year}). `, italic(title), `. ${url}`)
        : runs(italic(title), `. (${year}). ${url}`),
      note: 'De organisatie is auteur én website. Noem de naam daarom niet twee keer.',
    };
  },
};

const webNoDate: SourceType = {
  id: 'web-nodate',
  group: 'Internet',
  name: 'Webpagina zonder datum',
  blurb: 'Geen publicatiedatum? Dan gebruik je (z.d.) en een raadpleegdatum.',
  fields: [
    { key: 'author', label: 'Auteur', placeholder: 'Milieu Centraal', optional: true },
    {
      key: 'title',
      label: 'Titel van de webpagina',
      placeholder: 'Veelgestelde vragen over afval scheiden',
      full: true,
    },
    { key: 'site', label: 'Naam van de website', placeholder: 'Milieu Centraal' },
    { key: 'consult', label: 'Raadpleegdatum', type: 'date' },
    { key: 'url', label: 'URL', placeholder: 'https://www.example.nl/pagina', full: true },
  ],
  example: {
    author: 'Milieu Centraal',
    title: 'Veelgestelde vragen over afval scheiden',
    site: 'Milieu Centraal',
    consult: todayIso(),
    url: 'https://www.milieucentraal.nl/afval-scheiden',
  },
  build(values) {
    const author = value(values, 'author');
    const title = value(values, 'title') || '[Titel van de webpagina]';
    const site = value(values, 'site');
    const consulted = nlConsultDate(values.consult) || todayNl();
    const url = value(values, 'url') || '[URL]';
    const authors = parseAuthors(author);
    const sitePart = site && site !== authors[0]?.surname ? `${site}. ` : '';
    return {
      parenthetical: `(${citeName(author, title)}, z.d.)`,
      narrative: `Volgens ${citeName(author, title, true)} (z.d.)`,
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        author ? `${authorBlockDot(authors)} (z.d.). ` : '',
        italic(title),
        `. ${sitePart}Geraadpleegd op ${consulted}, van ${url}`,
      ),
      note: 'De raadpleegdatum staat alleen bij bronnen die kunnen veranderen, zoals een webpagina.',
    };
  },
};

/* --------------------------------- Boek --------------------------------- */

function bookReference(values: Record<string, string>) {
  const author = value(values, 'author');
  const authors = parseAuthors(author);
  const year = yearLabel(values.year);
  const title = value(values, 'title') || '[Titel van het boek]';
  const edition = editionLabel(values.edition);
  const publisher = value(values, 'publisher') || '[Uitgever]';
  return {
    author,
    authors,
    year,
    title,
    edition,
    publisher,
    reference: runs(
      `${authorBlockDot(authors)} (${year}). `,
      italic(title),
      edition ? ` (${edition}). ` : '. ',
      `${publisher}.`,
    ),
  };
}

const bookOne: SourceType = {
  id: 'book-1',
  group: 'Boek',
  name: 'Boek met 1 auteur',
  blurb: 'De titel van het boek staat cursief.',
  fields: [
    { key: 'author', label: 'Auteur', placeholder: 'De Vries, J.', hint: 'Achternaam, voorletters.' },
    { key: 'year', label: 'Jaar', placeholder: '2021' },
    { key: 'title', label: 'Titel van het boek', placeholder: 'Samenwerken in de zorg', full: true },
    { key: 'edition', label: 'Druk', placeholder: '2e druk', optional: true, hint: 'Laat leeg als het de eerste druk is.' },
    { key: 'publisher', label: 'Uitgever', placeholder: 'Boom' },
    { key: 'quotePage', label: 'Paginanummer voor een citaat', placeholder: '42', optional: true },
  ],
  example: {
    author: 'De Vries, J.',
    year: '2021',
    title: 'Samenwerken in de zorg',
    edition: '2e druk',
    publisher: 'Boom',
    quotePage: '42',
  },
  build(values) {
    const book = bookReference(values);
    return {
      parenthetical: `(${inTextNames(book.authors)}, ${book.year})`,
      narrative: `Volgens ${inTextNames(book.authors, true)} (${book.year})`,
      sortKey: sortKeyOf(book.authors, book.title),
      reference: book.reference,
      quote: quoteBlock(book.author, book.year, values.quotePage),
      note: 'Cursief: alleen de titel. De uitgever staat er zonder cursief achter.',
    };
  },
};

const bookTwo: SourceType = {
  id: 'book-2',
  group: 'Boek',
  name: 'Boek met 2 auteurs',
  blurb: 'In de lijst een & vóór de laatste auteur, in de tekst het woord en.',
  fields: [
    {
      key: 'author',
      label: 'Twee auteurs',
      placeholder: 'De Vries, J.; Jansen, P.',
      hint: 'Scheid de namen met een puntkomma (;).',
      full: true,
    },
    { key: 'year', label: 'Jaar', placeholder: '2019' },
    { key: 'title', label: 'Titel van het boek', placeholder: 'Basisboek projectmatig werken', full: true },
    { key: 'edition', label: 'Druk', placeholder: '3e druk', optional: true },
    { key: 'publisher', label: 'Uitgever', placeholder: 'Noordhoff' },
    { key: 'quotePage', label: 'Paginanummer voor een citaat', placeholder: '87', optional: true },
  ],
  example: {
    author: 'De Vries, J.; Jansen, P.',
    year: '2019',
    title: 'Basisboek projectmatig werken',
    edition: '3e druk',
    publisher: 'Noordhoff',
    quotePage: '87',
  },
  build(values) {
    const book = bookReference(values);
    return {
      parenthetical: `(${inTextNames(book.authors)}, ${book.year})`,
      narrative: `Volgens ${inTextNames(book.authors, true)} (${book.year})`,
      sortKey: sortKeyOf(book.authors, book.title),
      reference: book.reference,
      quote: quoteBlock(book.author, book.year, values.quotePage),
      note: 'In de lopende zin schrijf je "en", tussen haakjes gebruik je "&".',
    };
  },
};

const bookMulti: SourceType = {
  id: 'book-multi',
  group: 'Boek',
  name: 'Boek met 3 of meer auteurs',
  blurb: 'In de tekst: eerste auteur + et al. In de lijst: alle auteurs.',
  fields: [
    {
      key: 'author',
      label: 'Auteurs',
      placeholder: 'De Vries, J.; Jansen, P.; Bakker, M.; Smit, R.',
      hint: 'Scheid de namen met een puntkomma (;).',
      full: true,
    },
    { key: 'year', label: 'Jaar', placeholder: '2020' },
    { key: 'title', label: 'Titel van het boek', placeholder: 'Handboek organisatiekunde', full: true },
    { key: 'edition', label: 'Druk', placeholder: '4e druk', optional: true },
    { key: 'publisher', label: 'Uitgever', placeholder: 'Pearson' },
    { key: 'quotePage', label: 'Paginanummer voor een citaat', placeholder: '112', optional: true },
  ],
  example: {
    author: 'De Vries, J.; Jansen, P.; Bakker, M.; Smit, R.',
    year: '2020',
    title: 'Handboek organisatiekunde',
    edition: '4e druk',
    publisher: 'Pearson',
    quotePage: '112',
  },
  build(values) {
    const book = bookReference(values);
    return {
      parenthetical: `(${inTextNames(book.authors)}, ${book.year})`,
      narrative: `Volgens ${inTextNames(book.authors, true)} (${book.year})`,
      sortKey: sortKeyOf(book.authors, book.title),
      reference: book.reference,
      quote: quoteBlock(book.author, book.year, values.quotePage),
      note: 'Bij drie of meer auteurs gebruik je in de tekst altijd de eerste auteur + et al.',
    };
  },
};

const bookChapter: SourceType = {
  id: 'book-chapter',
  group: 'Boek',
  name: 'Hoofdstuk uit een verzamelbundel',
  blurb: 'Alleen het hoofdstuk is de bron; de bundel staat cursief.',
  fields: [
    { key: 'author', label: 'Auteur van het hoofdstuk', placeholder: 'Smit, A.' },
    { key: 'year', label: 'Jaar', placeholder: '2022' },
    { key: 'chapter', label: 'Titel van het hoofdstuk', placeholder: 'Cultuur en identiteit', full: true },
    {
      key: 'editors',
      label: 'Redacteuren van de bundel',
      placeholder: 'Jansen, P.; De Vries, J.',
      hint: 'Scheid de namen met een puntkomma (;).',
    },
    { key: 'book', label: 'Titel van de bundel', placeholder: 'Handboek sociologie', full: true },
    { key: 'pages', label: "Pagina's van het hoofdstuk", placeholder: '145-168' },
    { key: 'publisher', label: 'Uitgever', placeholder: 'Boom' },
  ],
  example: {
    author: 'Smit, A.',
    year: '2022',
    chapter: 'Cultuur en identiteit',
    editors: 'Jansen, P.; De Vries, J.',
    book: 'Handboek sociologie',
    pages: '145-168',
    publisher: 'Boom',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const year = yearLabel(values.year);
    const chapter = value(values, 'chapter') || '[Titel van het hoofdstuk]';
    const book = value(values, 'book') || '[Titel van de bundel]';
    const pages = clean(values.pages).replace(/-/g, '–');
    const publisher = value(values, 'publisher') || '[Uitgever]';
    return {
      parenthetical: parenthetical(author, year),
      narrative: narrative(author, year),
      sortKey: sortKeyOf(authors, chapter),
      reference: runs(
        `${authorBlockDot(authors)} (${year}). ${endDot(chapter)} In ${editorList(values.editors)} (Red.), `,
        italic(book),
        pages ? ` (pp. ${pages}). ` : '. ',
        `${publisher}.`,
      ),
      note: 'De redacteuren staan met hun voorletters vooraan: R. Jansen, niet Jansen, R.',
    };
  },
};

/* ------------------------------ Rapport & PDF ------------------------------ */

function reportReference(values: Record<string, string>, includePublisher: boolean) {
  const author = value(values, 'author');
  const authors = parseAuthors(author);
  const year = yearLabel(values.year);
  const title = value(values, 'title') || '[Titel van het rapport]';
  const number = clean(values.number).replace(/^rapport(nr\.?)?\s*/i, '');
  const publisher = includePublisher ? value(values, 'publisher') : '';
  const url = value(values, 'url') || '[URL]';
  return {
    author,
    authors,
    year,
    title,
    sortKey: sortKeyOf(authors, title),
    reference: runs(
      `${authorBlockDot(authors)} (${year}). `,
      italic(title),
      number ? ` (Rapportnr. ${number}). ` : '. ',
      publisher && publisher !== author ? `${publisher}. ` : '',
      url,
    ),
  };
}

const report: SourceType = {
  id: 'report',
  group: 'Rapport & PDF',
  name: 'Onderzoeksrapport',
  blurb: 'Rapport met rapportnummer, uitgever en URL.',
  fields: [
    { key: 'author', label: 'Organisatie of auteur', placeholder: 'Sociaal en Cultureel Planbureau', full: true },
    { key: 'year', label: 'Jaar', placeholder: '2023' },
    { key: 'title', label: 'Titel van het rapport', placeholder: 'De sociale staat van Nederland', full: true },
    { key: 'number', label: 'Rapportnummer', placeholder: '2023-12', optional: true },
    { key: 'publisher', label: 'Uitgever', placeholder: 'SCP', optional: true, hint: 'Laat leeg als de uitgever de organisatie zelf is.' },
    { key: 'url', label: 'URL', placeholder: 'https://www.example.nl/rapport.pdf', full: true },
  ],
  example: {
    author: 'Sociaal en Cultureel Planbureau',
    year: '2023',
    title: 'De sociale staat van Nederland',
    number: '2023-12',
    publisher: '',
    url: 'https://www.scp.nl/publicaties/2023/sociale-staat-van-nederland',
  },
  build(values) {
    const result = reportReference(values, true);
    return {
      parenthetical: `(${inTextNames(result.authors)}, ${result.year})`,
      narrative: `Volgens ${inTextNames(result.authors, true)} (${result.year})`,
      sortKey: result.sortKey,
      reference: result.reference,
      note: 'Het rapportnummer staat tussen ronde haken, direct na de cursieve titel.',
    };
  },
};

const municipal: SourceType = {
  id: 'municipal',
  group: 'Rapport & PDF',
  name: 'Beleidsstuk of gemeentelijk rapport',
  blurb: 'De gemeente is auteur. Een aparte uitgever valt weg.',
  fields: [
    { key: 'author', label: 'Gemeente of organisatie', placeholder: 'Gemeente Utrecht', full: true },
    { key: 'year', label: 'Jaar', placeholder: '2022' },
    { key: 'title', label: 'Titel van het beleidsstuk', placeholder: 'Beleidskader armoede 2022-2026', full: true },
    { key: 'number', label: 'Rapportnummer of kenmerk', placeholder: '2022/045', optional: true },
    { key: 'url', label: 'URL', placeholder: 'https://www.utrecht.nl/beleid', full: true },
  ],
  example: {
    author: 'Gemeente Utrecht',
    year: '2022',
    title: 'Beleidskader armoede 2022-2026',
    number: '2022/045',
    url: 'https://www.utrecht.nl/beleidskader-armoede',
  },
  build(values) {
    const result = reportReference(values, false);
    return {
      parenthetical: `(${inTextNames(result.authors)}, ${result.year})`,
      narrative: `Volgens ${inTextNames(result.authors, true)} (${result.year})`,
      sortKey: result.sortKey,
      reference: result.reference,
      note: 'De gemeente is auteur en uitgever in één. Je noemt de naam daarom één keer.',
    };
  },
};

/* --------------------------------- Media --------------------------------- */

const news: SourceType = {
  id: 'news',
  group: 'Media',
  name: 'Online krantenartikel',
  blurb: 'De krantentitel staat cursief, de artikeltitel niet.',
  fields: [
    { key: 'author', label: 'Auteur', placeholder: 'Van Dijk, M.', optional: true },
    { key: 'date', label: 'Datum van publicatie', type: 'date' },
    { key: 'title', label: 'Titel van het artikel', placeholder: 'Steeds meer jongeren nemen een tussenjaar', full: true },
    { key: 'paper', label: 'Naam van de krant', placeholder: 'de Volkskrant' },
    { key: 'url', label: 'URL', placeholder: 'https://www.volkskrant.nl/artikel', full: true },
  ],
  example: {
    author: 'Van Dijk, M.',
    date: '2024-05-03',
    title: 'Steeds meer jongeren nemen een tussenjaar',
    paper: 'de Volkskrant',
    url: 'https://www.volkskrant.nl/nieuws/tussenjaar',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const date = nlDate(values.date).full || 'z.d.';
    const title = value(values, 'title') || '[Titel van het artikel]';
    const paper = value(values, 'paper') || '[Naam van de krant]';
    const url = value(values, 'url') || '[URL]';
    return {
      parenthetical: `(${inTextNames(authors)}, ${nlDate(values.date).year || 'z.d.'})`,
      narrative: `Volgens ${inTextNames(authors, true)} (${nlDate(values.date).year || 'z.d.'})`,
      sortKey: sortKeyOf(authors, title),
      reference: authors.length
        ? runs(`${authorBlockDot(authors)} (${date}). ${endDot(title)} `, italic(paper), `. ${url}`)
        : runs(`${endDot(title)} (${date}). `, italic(paper), `. ${url}`),
      note: 'In Nederland schrijf je de datum als jaar, dag maand: (2024, 3 mei).',
    };
  },
};

const youtube: SourceType = {
  id: 'youtube',
  group: 'Media',
  name: 'YouTube-video',
  blurb: 'Na de cursieve titel staat [Video] tussen blokhaken.',
  fields: [
    { key: 'author', label: 'Naam van het kanaal', placeholder: 'NOS op 3', full: true },
    { key: 'date', label: 'Datum van publicatie', type: 'date' },
    { key: 'title', label: 'Titel van de video', placeholder: 'Wat is de Omgevingswet?', full: true },
    { key: 'url', label: 'URL', placeholder: 'https://www.youtube.com/watch?v=...', full: true },
  ],
  example: {
    author: 'NOS op 3',
    date: '2023-09-14',
    title: 'Wat is de Omgevingswet?',
    url: 'https://www.youtube.com/watch?v=abc123',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const date = nlDate(values.date).full || 'z.d.';
    const title = value(values, 'title') || '[Titel van de video]';
    const url = value(values, 'url') || '[URL]';
    return {
      parenthetical: `(${inTextNames(authors)}, ${nlDate(values.date).year || 'z.d.'})`,
      narrative: `Volgens ${inTextNames(authors, true)} (${nlDate(values.date).year || 'z.d.'})`,
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        `${authorBlockDot(authors)} (${date}). `,
        italic(title),
        ` [Video]. YouTube. ${url}`,
      ),
      note: 'Bij een letterlijk citaat uit een video zet je een tijdstempel in de tekst: (NOS op 3, 2023, 0:42).',
    };
  },
};

const podcast: SourceType = {
  id: 'podcast',
  group: 'Media',
  name: 'Podcast of podcastaflevering',
  blurb: 'Met afleveringsnummer en een tijdstempel voor citaten.',
  fields: [
    { key: 'author', label: 'Presentator of auteur', placeholder: 'De Vries, J.' },
    { key: 'date', label: 'Datum van de aflevering', type: 'date' },
    { key: 'title', label: 'Titel van de aflevering', placeholder: 'Waarom we steeds minder lezen', full: true },
    { key: 'podcast', label: 'Naam van de podcast', placeholder: 'De Kennis van Nu' },
    { key: 'number', label: 'Afleveringsnummer', placeholder: '12', optional: true },
    { key: 'timestamp', label: 'Tijdstempel voor een citaat', placeholder: '00:12:30', optional: true },
    { key: 'url', label: 'URL', placeholder: 'https://www.example.nl/podcast', full: true },
  ],
  example: {
    author: 'De Vries, J.',
    date: '2024-02-06',
    title: 'Waarom we steeds minder lezen',
    podcast: 'De Kennis van Nu',
    number: '12',
    timestamp: '00:12:30',
    url: 'https://www.nporadio1.nl/podcast/de-kennis-van-nu',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const date = nlDate(values.date).full || 'z.d.';
    const year = nlDate(values.date).year || 'z.d.';
    const title = value(values, 'title') || '[Titel van de aflevering]';
    const podcastName = value(values, 'podcast') || '[Naam van de podcast]';
    const number = clean(values.number);
    const stamp = clean(values.timestamp) || '[Tijdstempel]';
    const url = value(values, 'url') || '[URL]';
    const names = inTextNames(authors);
    const narrativeNames = inTextNames(authors, true);
    return {
      parenthetical: `(${names}, ${year})`,
      narrative: `Volgens ${narrativeNames} (${year})`,
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        `${authorBlock(authors)} (Presentator). (${date}). ${title.replace(/[.?!]$/, '')}`,
        number ? ` (Nr. ${number})` : '',
        ` [Audio podcastaflevering]. In `,
        italic(podcastName),
        `. ${url}`,
      ),
      quote: {
        label: 'Letterlijk citaat met tijdstempel',
        text: `"Je letterlijke citaat" (${names}, ${year}, ${stamp})`,
      },
      note: 'Een citaat uit audio krijgt altijd een tijdstempel. Een parafrase heeft dat niet nodig.',
    };
  },
};

/* ------------------------------ Tijdschrift ------------------------------ */

const journalArticle: SourceType = {
  id: 'article',
  group: 'Tijdschrift',
  name: 'Tijdschriftartikel (met DOI)',
  blurb: 'Een artikel uit een wetenschappelijk of vakblad, met DOI.',
  fields: [
    {
      key: 'author',
      label: 'Auteur(s)',
      placeholder: 'De Vries, J.; Jansen, P.',
      hint: 'Scheid de namen met een puntkomma (;).',
      full: true,
    },
    { key: 'year', label: 'Jaar', placeholder: '2020' },
    {
      key: 'title',
      label: 'Titel van het artikel',
      placeholder: 'Digitale vaardigheden van ouderen',
      full: true,
    },
    {
      key: 'journal',
      label: 'Naam van het tijdschrift',
      placeholder: 'Tijdschrift voor Gerontologie en Geriatrie',
    },
    { key: 'volume', label: 'Jaargang (volume)', placeholder: '30' },
    { key: 'issue', label: 'Nummer (issue)', placeholder: '5', optional: true },
    { key: 'pages', label: "Pagina's", placeholder: '12-13', optional: true },
    { key: 'quotePage', label: 'Paginanummer voor een citaat', placeholder: '12', optional: true },
    {
      key: 'doi',
      label: 'DOI of link',
      placeholder: '10.1007/s41189-020-0382-8',
      full: true,
      hint:
        'De vaste digitale code van een artikel, begint meestal met 10.xxxx. Zonder https://doi.org/ ervoor mag ook; een gewone link werkt ook.',
    },
  ],
  example: {
    author: 'De Vries, J.; Jansen, P.',
    year: '2020',
    title: 'Digitale vaardigheden van ouderen',
    journal: 'Tijdschrift voor Gerontologie en Geriatrie',
    volume: '30',
    issue: '5',
    pages: '12-13',
    quotePage: '12',
    doi: '10.1007/s41189-020-0382-8',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const year = yearLabel(values.year);
    const title = value(values, 'title') || '[Titel van het artikel]';
    const journal = value(values, 'journal');
    const volume = clean(values.volume);
    const issue = clean(values.issue);
    const pages = clean(values.pages).replace(/-/g, '–');
    const rawLink = clean(values.doi);
    const link = rawLink
      ? /^https?:\/\//i.test(rawLink)
        ? rawLink
        : `https://doi.org/${rawLink}`
      : '';
    return {
      parenthetical: `(${inTextNames(authors)}, ${year})`,
      narrative: `Volgens ${inTextNames(authors, true)} (${year})`,
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        `${authorBlockDot(authors)} (${year}). ${endDot(title)} `,
        journal ? italic(volume ? `${journal}, ${volume}` : journal) : '',
        issue ? `(${issue})` : '',
        pages ? `, ${pages}` : '',
        journal || issue || pages ? '. ' : '',
        link,
      ),
      quote: quoteBlock(author, year, values.quotePage),
      note: 'De artikeltitel staat rechtop. De naam van het tijdschrift en de jaargang staan cursief.',
    };
  },
};

/* ----------------------------- Secundaire bron ----------------------------- */

const secondary: SourceType = {
  id: 'secondary',
  group: 'Bron via een andere bron',
  name: 'Aangehaald in een andere bron',
  blurb: 'Je leest een bron die een andere bron aanhaalt: "geciteerd in".',
  fields: [
    { key: 'originalAuthor', label: 'Auteur van de oorspronkelijke bron', placeholder: 'De Vries, J.' },
    { key: 'originalYear', label: 'Jaar van de oorspronkelijke bron', placeholder: '2019' },
    { key: 'originalTitle', label: 'Titel van de oorspronkelijke bron', placeholder: 'Basisboek leren', full: true, optional: true },
    { key: 'author', label: 'Auteur van de bron die je zelf las', placeholder: 'Jansen, P.' },
    { key: 'year', label: 'Jaar van die bron', placeholder: '2024' },
    { key: 'title', label: 'Titel van die bron', placeholder: 'Onderwijs in beweging', full: true },
    { key: 'publisher', label: 'Uitgever', placeholder: 'Noordhoff', optional: true },
  ],
  example: {
    originalAuthor: 'De Vries, J.',
    originalYear: '2019',
    originalTitle: 'Basisboek leren',
    author: 'Jansen, P.',
    year: '2024',
    title: 'Onderwijs in beweging',
    publisher: 'Noordhoff',
  },
  build(values) {
    const originalAuthors = parseAuthors(value(values, 'originalAuthor'));
    const authors = parseAuthors(value(values, 'author'));
    const originalYear = yearLabel(values.originalYear);
    const year = yearLabel(values.year);
    const title = value(values, 'title') || '[Titel van de secundaire bron]';
    const publisher = value(values, 'publisher') || '[Uitgever]';
    return {
      parenthetical: `(${inTextNames(originalAuthors)}, ${originalYear}, geciteerd in ${inTextNames(authors)}, ${year})`,
      narrative: `Volgens ${inTextNames(originalAuthors, true)} (${originalYear}, geciteerd in ${inTextNames(authors, true)}, ${year})`,
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        `${authorBlockDot(authors)} (${year}). `,
        italic(title),
        `. ${publisher}.`,
      ),
      note: 'In de literatuurlijst komt alleen de bron die je zelf hebt gelezen. Noem de oorspronkelijke bron alleen in de tekst.',
    };
  },
};

/* ------------------------------ Lesmateriaal ------------------------------ */

const slides: SourceType = {
  id: 'slides',
  group: 'Lesmateriaal',
  name: 'Lesmateriaal of PowerPoint van je docent',
  blurb: 'Slides of een handout van je docent. Achter de titel zet je het soort bron tussen blokhaken.',
  fields: [
    { key: 'author', label: 'Naam van je docent', placeholder: 'Jansen, P.', hint: 'Achternaam, voorletters.' },
    { key: 'year', label: 'Jaar', placeholder: '2024' },
    { key: 'title', label: 'Titel van de presentatie', placeholder: 'Les 3: Gesprekken voeren', full: true },
    {
      key: 'kind',
      label: 'Soort lesmateriaal',
      placeholder: 'PowerPoint-slides',
      hint: 'Bijvoorbeeld PowerPoint-slides, handout of college-aantekeningen.',
    },
    { key: 'institution', label: 'Opleiding of instelling', placeholder: 'Hogeschool Utrecht', full: true },
    { key: 'url', label: 'Link naar de slides', placeholder: 'https://example.nl/slides', optional: true, full: true },
  ],
  example: {
    author: 'Jansen, P.',
    year: '2024',
    title: 'Les 3: Gesprekken voeren',
    kind: 'PowerPoint-slides',
    institution: 'Hogeschool Utrecht',
    url: 'https://example.nl/slides/gesprekken',
  },
  build(values) {
    const author = value(values, 'author');
    const authors = parseAuthors(author);
    const year = yearLabel(values.year);
    const title = value(values, 'title') || '[Titel van de presentatie]';
    const kind = value(values, 'kind') || 'PowerPoint-slides';
    const institution = value(values, 'institution');
    const url = value(values, 'url');
    return {
      parenthetical: parenthetical(author, year),
      narrative: narrative(author, year),
      sortKey: sortKeyOf(authors, title),
      reference: runs(
        `${authorBlockDot(authors)} (${year}). `,
        italic(title),
        ` [${kind}].`,
        institution ? ` ${institution}.` : '',
        url ? ` ${url}` : '',
      ),
      note: 'Staat de presentatie op een leeromgeving zoals Canvas? Gebruik dan de link naar de slides, niet naar de inlogpagina.',
    };
  },
};

export const SOURCES: SourceType[] = [
  webAuthor,
  webOrg,
  webNoDate,
  bookOne,
  bookTwo,
  bookMulti,
  bookChapter,
  report,
  municipal,
  news,
  youtube,
  podcast,
  journalArticle,
  slides,
  secondary,
];

export const GROUPS = [
  'Internet',
  'Tijdschrift',
  'Boek',
  'Rapport & PDF',
  'Lesmateriaal',
  'Media',
  'Bron via een andere bron',
];

export function sourcesInGroup(group: string): SourceType[] {
  return SOURCES.filter((source) => source.group === group);
}
