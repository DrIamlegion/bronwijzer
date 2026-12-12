import type { Author, BuildResult, Run } from './types';

export const MONTHS_NL = [
  'januari',
  'februari',
  'maart',
  'april',
  'mei',
  'juni',
  'juli',
  'augustus',
  'september',
  'oktober',
  'november',
  'december',
];

export function clean(value?: string): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export function endDot(value: string): string {
  return /[.?!]$/.test(value) ? value : `${value}.`;
}

/** "2024-05-03" -> { year: "2024", full: "2024, 3 mei" } */
export function nlDate(raw?: string): { year: string; full: string } {
  const value = clean(raw);
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(value);
  if (!match) return { year: value, full: value };
  const [, year, month, day] = match;
  if (!month) return { year, full: year };
  const monthName = MONTHS_NL[Number(month) - 1] ?? '';
  if (!day) return { year, full: `${year}, ${monthName}` };
  return { year, full: `${year}, ${Number(day)} ${monthName}` };
}

/** Raadpleegdatum in de vorm "9 december 2026" (dag maand jaar). */
export function nlConsultDate(raw?: string): string {
  const { full } = nlDate(raw);
  const match = /^(\d{4}),\s+(.+)$/.exec(full);
  if (match) return `${match[2]} ${match[1]}`;
  return full;
}

export function todayNl(): string {
  const now = new Date();
  return `${now.getDate()} ${MONTHS_NL[now.getMonth()]} ${now.getFullYear()}`;
}

export function todayIso(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Auteurs scheiden met een puntkomma: "De Vries, J.; Jansen, P." */
export function parseAuthors(raw?: string): Author[] {
  const value = (raw ?? '').replace(/\r/g, '').trim();
  if (!value) return [];
  return value
    .split(/[;\n]|\s&\s/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const comma = part.indexOf(',');
      if (comma === -1) return { surname: part, initials: '' };
      return {
        surname: part.slice(0, comma).trim(),
        initials: normaliseInitials(part.slice(comma + 1)),
      };
    });
}

function normaliseInitials(raw: string): string {
  const value = raw.replace(/\./g, '. ').replace(/\s+/g, ' ').trim();
  return value.replace(/\.\s*$/, '.');
}

export function refAuthor(author: Author): string {
  return author.initials ? `${author.surname}, ${author.initials}` : author.surname;
}

export function authorBlock(authors: Author[]): string {
  if (authors.length === 0) return '[Auteur]';
  if (authors.length === 1) return refAuthor(authors[0]);
  if (authors.length <= 20) {
    const head = authors.slice(0, -1).map(refAuthor).join(', ');
    return `${head}, & ${refAuthor(authors[authors.length - 1])}`;
  }
  return `${authors
    .slice(0, 19)
    .map(refAuthor)
    .join(', ')}, ... ${refAuthor(authors[authors.length - 1])}`;
}

export function authorBlockDot(authors: Author[]): string {
  return endDot(authorBlock(authors));
}

/**
 * Naam uit de tekst ("Jansen & De Vries") als auteursveld, met een placeholder
 * voor de voorletters. Zo is een voorbeeldregel nooit stilletjes fout.
 */
export function authorField(name: string): string {
  const parts = name
    .split(/\s*(?:&|\ben\b)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (parts.length > 0 ? parts : [name.trim()])
    .map((part) => `${part}, [voorletters]`)
    .join('; ');
}

/** Naam zoals die in de lopende tekst staat. */
export function inTextNames(authors: Author[], narrative = false): string {
  if (authors.length === 0) return '[Auteur]';
  if (authors.length === 1) return authors[0].surname;
  if (authors.length === 2) {
    return `${authors[0].surname} ${narrative ? 'en' : '&'} ${authors[1].surname}`;
  }
  return `${authors[0].surname} et al.`;
}

export function sortKeyOf(authors: Author[], fallback: string): string {
  return authors[0]?.surname || fallback;
}

export function yearLabel(raw?: string): string {
  return clean(raw) || 'z.d.';
}

export function pageLabel(raw?: string): string {
  const page = clean(raw);
  if (!page) return '[Paginanummer]';
  // Een webpagina heeft geen paginanummer. Dan mag je een paragraaf noemen.
  if (/^(?:par\.?|§)\s*\d/i.test(page)) {
    return page
      .replace(/^(?:par\.?|§)\s*/i, 'par. ')
      .replace(/-/g, '–');
  }
  return /[-–,]/.test(page) ? `pp. ${page.replace(/-/g, '–')}` : `p. ${page}`;
}

/** Editors krijgen voornaam-initialen eerst: "Jansen, R." -> "R. Jansen" */
export function editorList(raw?: string): string {
  const editors = parseAuthors(raw);
  if (editors.length === 0) return '[Redacteur]';
  const names = editors.map((editor) =>
    editor.initials ? `${editor.initials} ${editor.surname}` : editor.surname,
  );
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export function editionLabel(raw?: string): string {
  const value = clean(raw);
  if (!value) return '';
  if (/druk/i.test(value)) return value;
  if (/^\d+$/.test(value)) return `${value}e druk`;
  return value;
}

export function run(text: string, italic = false): Run {
  return { text, italic };
}

export function runs(...parts: Array<string | Run | false | null | undefined>): Run[] {
  const out: Run[] = [];
  for (const part of parts) {
    if (!part) continue;
    if (typeof part === 'string') {
      if (part) out.push({ text: part });
    } else {
      out.push(part);
    }
  }
  return out;
}

export function italic(text: string): Run {
  return { text, italic: true };
}

/** Haalt aanhalingstekens aan begin en eind weg, plus losse spaties. */
export function stripQuotes(value: string): string {
  return value
    .trim()
    .replace(/^[“”"„'‘’]+/, '')
    .replace(/[“”"„'‘’]+$/, '')
    .trim();
}

/** Leest auteur en jaar terug uit een bestaande lijstregel. */
export function citeFromPlain(plain: string): SampleSource {
  const trimmed = plain.trim();
  const yearMatch =
    /\((?:19|20)\d{2}[a-z]?(?:,[^()]*)?\)|\((?:z\.d\.|s\.d\.)(?:-[a-z])?\)/.exec(trimmed);
  const authorPart = (yearMatch ? trimmed.slice(0, yearMatch.index) : trimmed).trim();
  const year = yearMatch ? yearMatch[0].slice(1, -1).split(',')[0].trim() : '';

  // Zet "De Vries, J., Jansen, P." om naar "De Vries, J.; Jansen, P."
  const pairs = [...authorPart.matchAll(/([^,&]+?)\s*,\s*((?:[A-ZÀ-Ý]\.\s*)+)/g)].map(
    (match) => `${match[1].trim()}, ${match[2].trim().replace(/\s+/g, ' ')}`,
  );
  const author = (pairs.length > 0 ? pairs.join('; ') : authorPart).replace(
    /(?<=[a-zà-ÿ])\.$/,
    '',
  );

  return { author, year, title: '', page: '' };
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Opgemaakte regel voor het klembord, met cursieve titels. */
export function runsToHtml(parts: Run[]): string {
  return parts
    .map((part) => (part.italic ? `<em>${escapeHtml(part.text)}</em>` : escapeHtml(part.text)))
    .join('');
}

/** Zoekt de eerste run met (jaar) en zet de letter erachter. */
function addLetterToRuns(parts: Run[], year: string, suffix: string): Run[] {
  let done = false;
  return parts.map((part) => {
    if (done) return part;
    const needle = `(${year})`;
    if (!part.text.includes(needle)) return part;
    done = true;
    return { ...part, text: part.text.replace(needle, `(${year}${suffix})`) };
  });
}

/**
 * Twee of meer bronnen van dezelfde auteur(s) in hetzelfde jaar krijgen na
 * sortering op titel een letter achter het jaar: (2026a), (2026b).
 */
export function addYearLetters<T extends { runs: Run[]; plain: string; sortKey: string }>(
  entries: T[],
): T[] {
  const groups = new Map<string, number[]>();
  entries.forEach((entry, index) => {
    const cite = citeFromPlain(entry.plain);
    if (!cite.year) return;
    const key = `${entry.sortKey.toLowerCase()}|${cite.year.toLowerCase()}`;
    const list = groups.get(key) ?? [];
    list.push(index);
    groups.set(key, list);
  });

  const out = [...entries];
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    const ordered = [...indexes].sort((a, b) => out[a].plain.localeCompare(out[b].plain, 'nl'));
    ordered.forEach((entryIndex, position) => {
      if (position > 25) return;
      const letter = String.fromCharCode(97 + position);
      const cite = citeFromPlain(out[entryIndex].plain);
      const year = cite.year;
      // APA 7 schrijft bij twee bronnen zonder datum “z.d.-a” en “z.d.-b”.
      const suffix = /^(?:z\.d\.|s\.d\.)$/i.test(year) ? `-${letter}` : letter;
      out[entryIndex] = {
        ...out[entryIndex],
        runs: addLetterToRuns(out[entryIndex].runs, year, suffix),
        plain: out[entryIndex].plain.replace(`(${year})`, `(${year}${suffix})`),
      };
    });
  }
  return out;
}

/** Lijst met hanging indent, klaar voor Word en Google Docs. */
export function referenceListHtml(entries: Array<{ runs: Run[] }>): string {
  const items = entries
    .map(
      (entry) =>
        `<li style="margin:0 0 8pt 0;padding-left:24pt;text-indent:-24pt;">${runsToHtml(
          entry.runs,
        )}</li>`,
    )
    .join('');
  return `<ul style="margin:0;padding-left:24pt;list-style:none;font-family:Calibri,Arial,sans-serif;font-size:12pt;line-height:1.6;">${items}</ul>`;
}

export function plainText(parts: Run[]): string {
  return parts.map((part) => part.text).join('');
}

export type SampleSource = {
  author: string;
  year: string;
  title: string;
  page: string;
};

export function sampleCitation(source: SampleSource): {
  parenthetical: string;
  narrative: string;
  shortParenthetical: string;
  page: string;
  reference: Run[];
  sortKey: string;
} {
  const authors = parseAuthors(source.author);
  const names = inTextNames(authors);
  const narrativeNames = inTextNames(authors, true);
  const year = yearLabel(source.year);
  const page = pageLabel(source.page);
  const title = clean(source.title) || '[Titel van de bron]';

  return {
    parenthetical: `(${names}, ${year}, ${page})`,
    narrative: `Volgens ${narrativeNames} (${year}, ${page})`,
    shortParenthetical: `(${names}, ${year})`,
    page,
    sortKey: sortKeyOf(authors, title),
    reference: runs(
      `${authorBlockDot(authors)} (${year}). `,
      italic(title),
      '. [Uitgever].',
    ),
  };
}

export function toEntry(
  id: string,
  reference: Run[],
  sortKey: string,
  origin: string,
): {
  id: string;
  runs: Run[];
  plain: string;
  sortKey: string;
  origin: string;
} {
  return { id, runs: reference, plain: plainText(reference), sortKey, origin };
}

export function emptyResult(): BuildResult {
  return { parenthetical: '', narrative: '', reference: [], sortKey: '' };
}
