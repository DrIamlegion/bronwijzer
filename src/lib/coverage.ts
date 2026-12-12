import { citeFromPlain, parseAuthors } from './apa';
import type { ListEntry } from './types';

/**
 * Controle of de verwijzingen in de tekst en de regels in de literatuurlijst
 * bij elkaar passen. De app herkent een verwijzing aan de achternaam en het
 * jaartal. Dat is niet waterdicht: de gebruiker moet het zelf nalezen.
 */

/** Een verwijzing in de tekst, met de plek in de tekst. */
export type TextCitation = { label: string; name: string; year: string; index: number };

/** Een bijna-gelijke naam in de lijst, als voorstel bij een ontbrekende bron. */
export type NameSuggestion = { name: string; year: string; label: string };

/** Een verwijzing die niet in de lijst staat, met de reden als die bekend is. */
export type MissingCitation = TextCitation & {
  hint?: string;
  /** Een naam in de lijst die lijkt op de naam in de tekst. */
  suggestion?: NameSuggestion;
};

/** Een verwijzing die bij twee auteurs maar één naam noemt, met de juiste vorm. */
export type PartialCitation = TextCitation & { fix: string };

/** Een haakje met een naam maar zonder jaar, zoals (Jansen). */
export type YearlessCitation = { label: string; index: number };

const YEAR_ONLY = /^(?:(?:19|20)\d{2}[a-z]?|z\.d\.(?:-[a-z])?|s\.d\.(?:-[a-z])?)$/i;

/** Woorden die vaak voor een auteursnaam staan, maar er niet bij horen. */
const LEAD_IN =
  /^(?:zie\s+ook|zie|vgl\.?|vergelijk|bijvoorbeeld|bijv\.?|zoals|volgens|ook|en|maar|daarnaast|tevens|bovendien|uit|in|bij|aldus|het\s+rapport\s+van|het\s+onderzoek\s+van|onderzoek\s+van|rapport\s+van|de\s+cijfers\s+van)\s+/i;

/** "et al." hoort niet bij de achternaam. */
const ET_AL = /\s+(?:et\s+al\.?|e\.\s?a\.)$/i;

/** Alleen de bron die je zelf hebt gelezen telt: "(Jansen, 2020, zoals geciteerd in De Vries, 2021)". */
const SECONDARY = /(?:zoals\s+)?geciteerd\s+in\s+|cited\s+in\s+/i;

/** Ziet de inhoud van een haakje eruit als een naam? */
const NAME_ONLY =
  /^[A-ZÀ-Ý][\p{L}’'.-]+(?:\s+et\s+al\.?|\s*(?:&|en)\s*[A-ZÀ-Ý][\p{L}’'.-]+)?$/u;

/** Woorden die op een naam lijken, maar het niet zijn. */
const NOT_A_NAME =
  /^(?:zie|vgl|vergelijk|bijvoorbeeld|dus|kortom|hierboven|tabel|figuur|bijlage|hoofdstuk|paragraaf|pagina|stap|deel|dit|dat|deze|die|het|de|een)$/i;

/** Afkortingen als SPSS, AI en CBS zijn vaak geen bron met een jaar. */
const ABBREVIATION = /^[^a-z]+$/;

/** Een kop als "Literatuurlijst" stopt de tekst: de lijst zelf is geen lopende tekst. */
const REFERENCE_HEADING =
  /^\s*(?:\d+\.?\s*)?(literatuurlijst|bibliografie|referenties|bronnen|bronnenlijst)\s*:?\s*$/i;

/** Dezelfde kop midden in een regel, zoals bij tekst uit een pdf. */
const REFERENCE_HEADING_INLINE = /\b(literatuurlijst|bibliografie|referenties|bronnenlijst)\b/gi;

function bodyOf(text: string): string {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => REFERENCE_HEADING.test(line));
  if (start !== -1) return lines.slice(0, start).join('\n');

  // Uit een pdf komt een pagina als één lange regel. Knip bij de kop als er
  // daarna echte lijstregels met jaartallen volgen.
  let cut = -1;
  for (const match of text.matchAll(REFERENCE_HEADING_INLINE)) {
    const rest = text.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + 700);
    const years = rest.match(/\((?:19|20)\d{2}[a-z]?\)/g) ?? [];
    if (years.length >= 2) cut = match.index ?? cut;
  }
  return cut > 0 ? text.slice(0, cut) : text;
}

export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanName(value: string): string {
  let name = value.replace(/\s+/g, ' ').replace(/[,;:.]+$/, '').trim();
  while (LEAD_IN.test(name)) name = name.replace(LEAD_IN, '').trim();
  return name.replace(ET_AL, '').trim();
}

type CitationDraft = TextCitation & { key: string };

function addCitation(list: CitationDraft[], name: string, year: string, index: number) {
  const clean = cleanName(name);
  if (!clean || !YEAR_ONLY.test(year)) return;
  const key = `${fold(clean)}|${fold(year)}`;
  if (list.some((item) => item.key === key)) return;
  list.push({ label: `${clean} (${year})`, name: clean, year, index, key });
}

function fromParentheses(text: string, list: CitationDraft[], yearless: YearlessCitation[]) {
  const pattern = /\(([^()]{2,240})\)/g;
  for (const match of text.matchAll(pattern)) {
    const bodyStart = (match.index ?? 0) + 1;
    // De naam van het vorige deel geldt ook voor "(Jansen, 2020a; 2020b)".
    let previousName = '';
    let cursor = 0;
    for (const part of match[1].split(';')) {
      const at = bodyStart + cursor;
      cursor += part.length + 1;
      const whole = part.split(SECONDARY).pop() ?? part;

      // Breekt de verwijzing over een pagina-einde? Dan staat er kop- of
      // voettekst tussen de naam en het jaar: "(Jansen, … pagina 1 2020)".
      if (whole.includes('\n')) {
        const tail = whole.slice(whole.indexOf('\n'));
        const yearPattern = /\b(?:19|20)\d{2}[a-z]?\b|\b(?:z|s)\.d\./i;
        const year = yearPattern.exec(tail)?.[0] ?? yearPattern.exec(whole)?.[0];
        // De naam is alles vóór de regeleinde, ook als hij een komma bevat.
        const name = cleanName(whole.slice(0, whole.indexOf('\n')));
        if (year && name) {
          addCitation(list, name, year, at);
          continue;
        }
      }

      const pieces = whole
        .split(',')
        .map((piece) => piece.trim())
        .filter(Boolean);
      const yearIndex = pieces.findIndex((piece) => YEAR_ONLY.test(piece));
      if (yearIndex < 0) {
        const name = cleanName(whole);
        if (
          name &&
          NAME_ONLY.test(name) &&
          !NOT_A_NAME.test(name) &&
          !ABBREVIATION.test(name) &&
          !yearless.some((item) => item.label === name)
        ) {
          yearless.push({ label: name, index: at });
        }
        continue;
      }
      if (yearIndex === 0 && !previousName) continue;
      if (yearIndex > 0) previousName = pieces.slice(0, yearIndex).join(', ');
      // Zet de cursor op de naam, niet op een woord ervoor zoals "zie".
      const nameAt = at + Math.max(0, whole.indexOf(cleanName(previousName)));
      // "(Jansen, 2020a, 2020b)" noemt twee werken van dezelfde auteur.
      for (const year of pieces.slice(yearIndex).filter((piece) => YEAR_ONLY.test(piece))) {
        addCitation(list, previousName, year, nameAt);
      }
    }
  }
}

function fromNarrative(text: string, list: CitationDraft[]) {
  // Een komma mag in de naam staan, zoals bij "Ministerie van Onderwijs, Cultuur en Wetenschap".
  const pattern =
    /\b([A-ZÀ-Ý][\p{L}’'.-]*(?:(?:\s*,\s*|\s+)[\p{L}’'.-]+){0,5})\s*\(((?:(?:19|20)\d{2}[a-z]?|z\.d\.(?:-[a-z])?|s\.d\.(?:-[a-z])?)(?:,\s*(?:(?:19|20)\d{2}[a-z]?))*)/gu;
  for (const match of text.matchAll(pattern)) {
    // Zet de cursor op de naam, niet op een woord ervoor zoals "volgens".
    const nameAt = (match.index ?? 0) + Math.max(0, match[1].indexOf(cleanName(match[1])));
    // "Jansen (2020a, 2020b)" noemt twee werken van dezelfde auteur.
    for (const year of match[2].split(',').map((piece) => piece.trim())) {
      addCitation(list, match[1], year, nameAt);
    }
  }
}

type Drafts = { citations: CitationDraft[]; yearless: YearlessCitation[] };

function collect(text: string): Drafts {
  const list: CitationDraft[] = [];
  const yearless: YearlessCitation[] = [];
  const body = bodyOf(text);
  if (body.trim()) {
    fromParentheses(body, list, yearless);
    fromNarrative(body, list);
  }
  return { citations: list, yearless };
}

/** Haalt alle verwijzingen uit de tekst die een naam en een jaar hebben. */
export function textCitations(text: string): TextCitation[] {
  return collect(text)
    .citations.map(({ label, name, year, index }) => ({ label, name, year, index }))
    .sort((a, b) => a.index - b.index);
}

/** Haakjes met een naam maar zonder jaar. */
export function yearlessCitations(text: string): YearlessCitation[] {
  return collect(text).yearless.sort((a, b) => a.index - b.index);
}

function matchesName(citationName: string, surname: string): boolean {
  const haystack = fold(citationName);
  const needle = fold(surname);
  if (!haystack || !needle) return false;
  // Hele woorden, zodat "Jansen" niet in "Jansenius" valt.
  return ` ${haystack} `.includes(` ${needle} `);
}

/** Jaartal met de letter erachter, zoals "2020a"; leeg bij z.d. */
function yearOf(value: string): string {
  return /(?:19|20)\d{2}[a-z]?/i.exec(value)?.[0].toLowerCase() ?? '';
}

function matchesYear(citationYear: string, entryYear: string): boolean {
  const a = yearOf(citationYear);
  const b = yearOf(entryYear);
  if (a && b) {
    if (a.slice(0, 4) !== b.slice(0, 4)) return false;
    // 2020a en 2020b zijn twee bronnen. Een ontbrekende letter telt niet als verschil.
    return !a[4] || !b[4] || a[4] === b[4];
  }
  // Een jaar in de lijstregel en "z.d." in de tekst is een verschil, niet een treffer.
  return !entryYear.trim() || (!a && !b);
}

type Identity = {
  entry: ListEntry;
  /** Alle achternamen van de regel, niet alleen de eerste. */
  surnames: string[];
  /** Korte namen uit de regel, zoals CBS bij een organisatie. Tellen niet als auteur. */
  aliases: string[];
  year: string;
};

function allNames(item: Identity): string[] {
  return [...item.surnames, ...item.aliases];
}

function identityOf(entry: ListEntry): Identity {
  const cite = citeFromPlain(entry.plain);
  const surnames = parseAuthors(cite.author)
    .map((author) => author.surname.trim())
    .filter(Boolean);
  if (surnames.length === 0 && entry.sortKey) surnames.push(entry.sortKey);
  // "Centraal Bureau voor de Statistiek (CBS)" is in de tekst kortweg "CBS".
  const aliases: string[] = [];
  for (const match of cite.author.matchAll(/\(([A-Z][A-Z&.\s-]{1,9})\)/g)) {
    const short = match[1].trim();
    if (short && !surnames.includes(short)) aliases.push(short);
  }
  return { entry, surnames, aliases, year: cite.year };
}

/** Tussenvoegsels die niet meetellen als twee namen bijna gelijk zijn. */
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

/** “De Vries” en “Vries” worden hetzelfde. */
function coreName(value: string): string {
  const parts = fold(value).split(' ').filter(Boolean);
  while (parts.length > 1 && PARTICLES.has(parts[0])) parts.shift();
  return parts.join(' ');
}

/** Aantal letters dat je moet wisselen om van a naar b te komen. */
function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= b.length; column += 1) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + cost,
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/** Lijkt de naam uit de tekst op de naam in de lijst? */
export function namesAlike(citationName: string, entryName: string): boolean {
  const a = coreName(citationName);
  const b = coreName(entryName);
  if (!a || !b) return false;
  if (a === b) return true;
  const longest = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) > 2) return false;
  // Twee letters verschil alleen bij een lange naam, anders wordt het te vaag.
  return levenshtein(a, b) <= (longest >= 7 ? 2 : 1);
}

/** Zoekt een bijna-gelijke naam met hetzelfde jaar in de lijst. */
function suggestionFor(
  citation: TextCitation,
  identities: Identity[],
): NameSuggestion | undefined {
  let best: { item: Identity; distance: number } | null = null;
  for (const item of identities) {
    if (!matchesYear(citation.year, item.year)) continue;
    for (const surname of item.surnames) {
      if (!namesAlike(citation.name, surname)) continue;
      const value = levenshtein(coreName(citation.name), coreName(surname));
      if (!best || value < best.distance) best = { item, distance: value };
    }
  }
  if (!best) return undefined;
  const names =
    best.item.surnames.length === 2
      ? best.item.surnames.join(' & ')
      : best.item.surnames[0];
  if (!names) return undefined;
  return { name: names, year: best.item.year, label: `${names} (${best.item.year})` };
}

/** Hoeveel achternamen van de regel de tekst noemt. */
function namedCount(citationName: string, surnames: string[]): number {
  return surnames.filter((surname) => matchesName(citationName, surname)).length;
}

function sameSource(citation: TextCitation, item: Identity): boolean {
  if (!matchesYear(citation.year, item.year)) return false;
  // Bij twee auteurs horen beide namen in de tekst te staan.
  if (item.surnames.length === 2) return namedCount(citation.name, item.surnames) === 2;
  return namedCount(citation.name, allNames(item)) > 0;
}

/** Fouten in de lijst zelf: dezelfde bron twee keer, of twee bronnen zonder letter. */
function listIssuesOf(identities: Identity[]): string[] {
  const groups = new Map<string, Identity[]>();
  for (const item of identities) {
    const key = `${fold(item.surnames[0] ?? '')}|${yearOf(item.year)}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }

  const issues: string[] = [];
  for (const bucket of groups.values()) {
    if (bucket.length < 2) continue;
    // Twee bronnen zonder datum hebben al z.d.-a en z.d.-b. Dan is er geen fout meer.
    if (bucket.every((item) => /^(?:z\.d\.|s\.d\.)-[a-z]$/i.test(item.year))) continue;
    const name = bucket[0].surnames[0] ?? bucket[0].entry.sortKey;
    const year = bucket[0].year || 'z.d.';
    const duplicate = new Set(bucket.map((item) => item.entry.plain)).size < bucket.length;
    issues.push(
      duplicate
        ? `${name} (${year}) staat twee keer in je lijst.`
        : `Je hebt twee bronnen van ${name} uit ${year}. Zet a en b achter het jaar.`,
    );
  }
  return issues;
}

export type Coverage = {
  citations: TextCitation[];
  /** Verwijzingen in de tekst zonder regel in de lijst. */
  missingInList: MissingCitation[];
  /** Verwijzingen die maar één van de twee auteurs noemen. */
  partial: PartialCitation[];
  /** Haakjes met een naam maar zonder jaar. */
  withoutYear: YearlessCitation[];
  /** Fouten in de lijst zelf. */
  listIssues: string[];
  /** Regels in de lijst die nergens in de tekst staan. */
  missingInText: ListEntry[];
};

export function checkCoverage(text: string, entries: ListEntry[]): Coverage {
  const { citations, yearless } = collect(text);
  const identities = entries.map((entry) => identityOf(entry));
  const used = new Set<string>();
  const missingInList: MissingCitation[] = [];
  const partial: PartialCitation[] = [];

  for (const citation of citations) {
    const hits = identities.filter((item) => sameSource(citation, item));
    if (hits.length > 0) {
      hits.forEach((item) => used.add(item.entry.id));
      continue;
    }

    // Noemt de tekst bij een bron met twee auteurs maar één naam, met het juiste jaar?
    const half = identities.find(
      (item) =>
        item.surnames.length === 2 &&
        matchesYear(citation.year, item.year) &&
        namedCount(citation.name, item.surnames) === 1,
    );
    if (half) {
      used.add(half.entry.id);
      partial.push({
        ...citation,
        fix: `noem beide namen: ${half.surnames.join(' & ')} (${citation.year})`,
      });
      continue;
    }

    // Staat de naam wel in de lijst, maar met een ander jaar? Zeg dat erbij.
    const nameMatch = identities.find(
      (item) => namedCount(citation.name, allNames(item)) > 0,
    );
    const hint = nameMatch?.year ? `staat in je lijst met ${nameMatch.year}` : undefined;
    const suggestion = nameMatch ? undefined : suggestionFor(citation, identities);
    missingInList.push({ ...citation, hint, suggestion });
  }

  // Alleen namen die precies in je lijst staan: dan is een ontbrekend jaar echt een fout.
  // Zo geeft "(zie bijlage)", "(EU)", "(EU-lidstaat)" of "(Ma)" geen valse melding.
  const namesRow = (label: string, item: Identity): boolean => {
    const target = fold(label);
    if (!target) return false;
    if (allNames(item).some((name) => fold(name) === target)) return true;
    return item.surnames.length > 1 && fold(item.surnames.join(' ')) === target;
  };
  const withoutYear = yearless.filter((item) =>
    identities.some((identity) => namesRow(item.label, identity)),
  );

  // Een haakje zonder jaar noemt de bron wel: geen melding "niet in de tekst" erbij.
  for (const item of withoutYear) {
    for (const identity of identities) {
      if (namesRow(item.label, identity)) used.add(identity.entry.id);
    }
  }

  const missingInText = identities
    .filter((item) => !used.has(item.entry.id))
    .map((item) => item.entry);

  return {
    citations,
    missingInList,
    partial,
    withoutYear,
    listIssues: listIssuesOf(identities),
    missingInText,
  };
}
