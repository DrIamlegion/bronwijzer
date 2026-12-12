import { clean, parseAuthors } from './apa';
import { SOURCES } from './sources';
import type { Author, Run, SourceType } from './types';

/**
 * Leest een RIS-bestand, BibTeX of een geplakte APA-regel en maakt daar een
 * bron van. Alles gebeurt in de browser: er gaat niets naar een server.
 */

export type ImportKind = 'ris' | 'bibtex' | 'apa';

export type ImportedSource = {
  /** Korte regel voor de lijst met treffers. */
  label: string;
  kind: ImportKind;
  source: SourceType;
  values: Record<string, string>;
};

export type ImportData = { runs: Run[]; sortKey: string; origin: string };

const PARTICLES = new Set([
  'de',
  'den',
  'der',
  'des',
  'van',
  'ter',
  'ten',
  'te',
  'la',
  'le',
  'du',
  'di',
  'da',
]);

function initialsOf(names: string): string {
  return names
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0].toUpperCase()}.`)
    .join(' ');
}

/** “Jan Jansen”, “Jansen, Jan” en “Jansen, J.” worden “Jansen, J.”. */
export function personName(raw: string): string {
  const value = clean(raw.replace(/[{}]/g, ''));
  if (!value) return '';

  let surname: string;
  let firstNames: string;
  if (value.includes(',')) {
    const comma = value.indexOf(',');
    surname = value.slice(0, comma).trim();
    firstNames = value.slice(comma + 1).replace(/[.]/g, ' ').trim();
  } else {
    const parts = value.split(/\s+/).filter(Boolean);
    let start = parts.length - 1;
    while (start > 1 && PARTICLES.has(parts[start - 1].toLowerCase())) start -= 1;
    surname = parts.slice(start).join(' ');
    firstNames = parts.slice(0, start).join(' ');
  }

  const proper = surname.charAt(0).toUpperCase() + surname.slice(1);
  const initials = initialsOf(firstNames);
  return initials ? `${proper}, ${initials}` : proper;
}

function joinPeople(raw: string[], split: 'and' | 'none' = 'none'): string {
  const list =
    split === 'and'
      ? raw.flatMap((value) => value.split(/\s+and\s+/i))
      : raw;
  return list.map(personName).filter(Boolean).join('; ');
}

function byId(id: string): SourceType {
  return SOURCES.find((item) => item.id === id) ?? SOURCES[0];
}

type Details = {
  author: string;
  year: string;
  title: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  site?: string;
  editors?: string;
  book?: string;
  number?: string;
  doi?: string;
  url?: string;
};

function buildImport(kind: ImportKind, type: 'journal' | 'book' | 'chapter' | 'report' | 'web', data: Details): ImportedSource {
  const authors = parseAuthors(data.author);
  const values: Record<string, string> = {};
  let source: SourceType;

  if (type === 'journal') {
    source = byId('article');
    values.author = data.author;
    values.year = data.year;
    values.title = data.title;
    values.journal = data.journal ?? '';
    values.volume = data.volume ?? '';
    values.issue = data.issue ?? '';
    values.pages = data.pages ?? '';
    values.doi = data.doi || data.url || '';
  } else if (type === 'chapter') {
    source = byId('book-chapter');
    values.author = data.author;
    values.year = data.year;
    values.chapter = data.title;
    values.editors = data.editors ?? '';
    values.book = data.book ?? data.journal ?? '';
    values.pages = data.pages ?? '';
    values.publisher = data.publisher ?? '';
  } else if (type === 'report') {
    source = byId('report');
    values.author = data.author;
    values.year = data.year;
    values.title = data.title;
    values.number = data.number ?? '';
    values.publisher = data.publisher ?? '';
    values.url = data.url || (data.doi ? `https://doi.org/${data.doi}` : '');
  } else if (type === 'web') {
    source = byId(data.author ? 'web-author' : 'web-org');
    values.author = data.author || data.site || '';
    values.year = data.year;
    values.title = data.title;
    values.site = data.site ?? '';
    values.url = data.url || (data.doi ? `https://doi.org/${data.doi}` : '');
  } else {
    source = byId(authors.length >= 3 ? 'book-multi' : authors.length === 2 ? 'book-2' : 'book-1');
    values.author = data.author;
    values.year = data.year;
    values.title = data.title;
    values.publisher = data.publisher ?? '';
  }

  const first = authors[0]?.surname || data.title || 'Bron';
  return {
    label: `${first} (${data.year || 'z.d.'})`,
    kind,
    source,
    values,
  };
}

/* --------------------------------- RIS ---------------------------------- */

type RisRecord = { type: string; fields: Map<string, string[]> };

function risRecords(text: string): RisRecord[] {
  const records: RisRecord[] = [];
  let current: RisRecord | null = null;
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9])\s{2}-\s?(.*)$/.exec(line);
    if (!match) {
      if (current && line.trim()) {
        const last = [...current.fields.values()].pop();
        if (last) last[last.length - 1] = `${last[last.length - 1]} ${line.trim()}`.trim();
      }
      continue;
    }
    const [, tag, value] = match;
    if (tag === 'TY') {
      current = { type: value.trim().toUpperCase(), fields: new Map() };
      records.push(current);
      continue;
    }
    if (!current) continue;
    if (tag === 'ER') {
      current = null;
      continue;
    }
    const list = current.fields.get(tag) ?? [];
    list.push(value.trim());
    current.fields.set(tag, list);
  }
  return records;
}

function risValue(record: RisRecord, ...tags: string[]): string {
  for (const tag of tags) {
    const value = record.fields.get(tag)?.[0];
    if (value) return clean(value);
  }
  return '';
}

export function parseRis(text: string): ImportedSource[] {
  const out: ImportedSource[] = [];
  for (const record of risRecords(text)) {
    const author = joinPeople(record.fields.get('AU') ?? record.fields.get('A1') ?? []);
    const editors = joinPeople(record.fields.get('A2') ?? record.fields.get('ED') ?? []);
    const year = /((?:19|20)\d{2})/.exec(risValue(record, 'PY', 'Y1', 'DA'))?.[1] ?? '';
    const title = risValue(record, 'TI', 'T1');
    if (!title) continue;
    const journal = risValue(record, 'JO', 'JF', 'T2', 'J1');
    const start = risValue(record, 'SP');
    const end = risValue(record, 'EP');
    const doi = risValue(record, 'DO').replace(/^https?:\/\/doi\.org\//i, '');
    const url = risValue(record, 'UR');
    const data: Details = {
      author,
      year,
      title,
      journal,
      volume: risValue(record, 'VL'),
      issue: risValue(record, 'IS'),
      pages: start ? (end ? `${start}–${end}` : start) : '',
      publisher: risValue(record, 'PB'),
      editors,
      book: risValue(record, 'BT', 'T2'),
      number: risValue(record, 'M1', 'IS'),
      doi,
      url,
    };

    const type = record.type;
    if (type === 'JOUR' || type === 'JFULL') {
      out.push(buildImport('ris', 'journal', data));
    } else if (type === 'CHAP' || type === 'ECHAP' || type === 'CONF') {
      out.push(buildImport('ris', 'chapter', data));
    } else if (type === 'RPRT' || type === 'THES') {
      out.push(buildImport('ris', 'report', data));
    } else if (type === 'BOOK' || type === 'EBOOK') {
      out.push(buildImport('ris', 'book', data));
    } else {
      out.push(buildImport('ris', hasUrlOrDoi(data) ? 'web' : 'book', data));
    }
  }
  return out;
}

function hasUrlOrDoi(data: Details): boolean {
  return Boolean(data.url || data.doi);
}

/* --------------------------------- BibTeX -------------------------------- */

export function parseBibtex(text: string): ImportedSource[] {
  const out: ImportedSource[] = [];
  const chunks = text.split(/@(?=\w+\s*[{(])/).slice(1);
  for (const chunk of chunks) {
    const typeMatch = /^(\w+)\s*[{(]/.exec(chunk);
    if (!typeMatch) continue;
    const type = typeMatch[1].toLowerCase();
    const fields: Record<string, string> = {};
    const pattern = /(\w+)\s*=\s*(\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|([^,\n]+))/g;
    for (const match of chunk.matchAll(pattern)) {
      const key = match[1].toLowerCase();
      const value = (match[3] ?? match[4] ?? match[5] ?? '')
        .replace(/[{}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      fields[key] = value;
    }

    const author = joinPeople(fields.author ? [fields.author] : [], 'and');
    const editors = joinPeople(fields.editor ? [fields.editor] : [], 'and');
    const year =
      /((?:19|20)\d{2})/.exec(fields.year ?? fields.date ?? '')?.[1] ?? '';
    const title = fields.title ?? '';
    if (!title) continue;
    const data: Details = {
      author,
      year,
      title,
      journal: fields.journal ?? fields.journaltitle ?? fields.booktitle ?? '',
      volume: fields.volume ?? '',
      issue: fields.number ?? '',
      pages: (fields.pages ?? '').replace(/--+/g, '–'),
      publisher: fields.publisher ?? '',
      editors,
      book: fields.booktitle ?? '',
      number: fields.number ?? '',
      doi: (fields.doi ?? '').replace(/^https?:\/\/doi\.org\//i, ''),
      url: fields.url ?? '',
    };

    if (type === 'article') {
      out.push(buildImport('bibtex', 'journal', data));
    } else if (type === 'incollection' || type === 'inbook') {
      out.push(buildImport('bibtex', 'chapter', data));
    } else if (type === 'techreport' || type === 'report' || type === 'phdthesis' || type === 'mastersthesis') {
      out.push(buildImport('bibtex', 'report', data));
    } else if (type === 'book' || type === 'booklet' || type === 'proceedings') {
      out.push(buildImport('bibtex', 'book', data));
    } else {
      out.push(buildImport('bibtex', hasUrlOrDoi(data) ? 'web' : 'book', data));
    }
  }
  return out;
}

/* -------------------------------- APA-regel ------------------------------- */

export function parseApaLine(line: string): ImportedSource | null {
  const text = clean(line);
  if (!text) return null;
  const yearMatch = /\((?:19|20)\d{2}[a-z]?(?:,[^()]*)?\)|\((?:z\.d\.|s\.d\.)\)/.exec(text);
  if (!yearMatch) return null;

  const before = text.slice(0, yearMatch.index).trim();
  const year = yearMatch[0].slice(1, -1).split(',')[0].trim();
  const pairs = [...before.matchAll(/([^,&]+?)\s*,\s*((?:[A-ZÀ-Ý]\.\s*)+)/g)].map((match) => ({
    surname: match[1].trim(),
    initials: match[2].trim().replace(/\s+/g, ' '),
  }));
  const authors: Author[] = pairs.length > 0 ? pairs : [];
  const author = authors
    .map((item) => (item.initials ? `${item.surname}, ${item.initials}` : item.surname))
    .join('; ');

  // Zonder auteurs begint de regel met de titel.
  let rest = text.slice(yearMatch.index + yearMatch[0].length).replace(/^[\s.]+/, '').trim();
  let title = '';
  if (!author && before) {
    const dot = before.indexOf('. ');
    title = dot === -1 ? before.replace(/\.$/, '') : before.slice(0, dot);
    rest = [dot === -1 ? '' : before.slice(dot + 2), rest].filter(Boolean).join(' ').trim();
  }

  const titleDot = rest.indexOf('. ');
  if (!title) {
    title = titleDot === -1 ? rest.replace(/\.$/, '') : rest.slice(0, titleDot);
  }
  const afterTitle = titleDot === -1 ? '' : rest.slice(titleDot + 2).trim();
  if (!title) return null;

  const doi = /10\.\d{4,}\/\S+/.exec(afterTitle)?.[0] ?? '';
  const url = /https?:\/\/[^\s]+/i.exec(afterTitle)?.[0] ?? '';
  const source = afterTitle.replace(url, '').replace(/[.\s]+$/, '').trim();

  const chapter = /^In\s+(.+?)\s*\(Red\.\),\s*(.+?)(?:\s*\(pp\.\s*([^)]+)\))?\.?$/i.exec(source);
  if (chapter) {
    return buildImport('apa', 'chapter', {
      author,
      year,
      title,
      editors: chapter[1],
      book: chapter[2].trim(),
      pages: (chapter[3] ?? '').trim(),
      publisher: '',
      url,
      doi,
    });
  }

  const journal = /^(.+?),\s*(\d+)(?:\((\d+)\))?(?:,\s*([\d–-]+))?\.?$/.exec(source);
  if (journal && !/^https?:/i.test(source)) {
    return buildImport('apa', 'journal', {
      author,
      year,
      title,
      journal: journal[1].trim(),
      volume: journal[2],
      issue: journal[3] ?? '',
      pages: journal[4] ?? '',
      doi,
      url,
    });
  }

  if (url || doi) {
    return buildImport('apa', 'web', {
      author,
      year,
      title,
      site: source,
      url,
      doi,
    });
  }

  return buildImport('apa', 'book', {
    author,
    year,
    title,
    publisher: source,
  });
}

/* ------------------------------ Alles samen ------------------------------ */

export function parseImports(text: string): ImportedSource[] {
  const value = text.trim();
  if (!value) return [];
  if (/^TY\s{2}-\s/m.test(value)) return parseRis(value);
  if (/@\w+\s*[{(]/.test(value)) return parseBibtex(value);
  return value
    .split(/\r?\n/)
    .map((line) => parseApaLine(line))
    .filter((item): item is ImportedSource => item !== null);
}

/** De klaar-voor-de-lijst-regel, met het juiste brontype en de APA-opmaak. */
export function importData(item: ImportedSource): ImportData {
  const built = item.source.build(item.values);
  return {
    runs: built.reference,
    sortKey: built.sortKey,
    origin: `${item.source.name} · Import`,
  };
}
