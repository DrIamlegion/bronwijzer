import { citeFromPlain, parseAuthors } from './apa';
import type { ListEntry } from './types';

/**
 * Controle of de verwijzingen in de tekst en de regels in de literatuurlijst
 * bij elkaar passen. De app herkent een verwijzing aan de achternaam en het
 * jaartal. Dat is niet waterdicht: de gebruiker moet het zelf nalezen.
 */

export type TextCitation = { label: string; name: string; year: string };

/** Een verwijzing die niet in de lijst staat, met de reden als die bekend is. */
export type MissingCitation = TextCitation & { hint?: string };

/** Een verwijzing die bij twee auteurs maar één naam noemt, met de juiste vorm. */
export type PartialCitation = TextCitation & { fix: string };

const YEAR_ONLY = /^(?:(?:19|20)\d{2}[a-z]?|z\.d\.|s\.d\.)$/i;

/** Woorden die vaak voor een auteursnaam staan, maar er niet bij horen. */
const LEAD_IN =
  /^(?:zie\s+ook|zie|vgl\.?|vergelijk|bijvoorbeeld|bijv\.?|zoals|volgens|uit|in|bij|aldus|het\s+rapport\s+van|het\s+onderzoek\s+van|onderzoek\s+van|rapport\s+van|de\s+cijfers\s+van)\s+/i;

/** "et al." hoort niet bij de achternaam. */
const ET_AL = /\s+(?:et\s+al\.?|e\.\s?a\.)$/i;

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

function addCitation(list: CitationDraft[], name: string, year: string) {
  const clean = cleanName(name);
  if (!clean || !YEAR_ONLY.test(year)) return;
  const key = `${fold(clean)}|${fold(year)}`;
  if (list.some((item) => item.key === key)) return;
  list.push({ label: `${clean} (${year})`, name: clean, year, key });
}

function fromParentheses(text: string, list: CitationDraft[]) {
  const pattern = /\(([^()]{2,240})\)/g;
  for (const match of text.matchAll(pattern)) {
    // De naam van het vorige deel geldt ook voor "(Jansen, 2020a; 2020b)".
    let previousName = '';
    for (const part of match[1].split(';')) {
      const pieces = part.split(',').map((piece) => piece.trim());
      const yearIndex = pieces.findIndex((piece) => YEAR_ONLY.test(piece));
      if (yearIndex < 0) continue;
      if (yearIndex === 0 && !previousName) continue;
      if (yearIndex > 0) previousName = pieces.slice(0, yearIndex).join(', ');
      // "(Jansen, 2020a, 2020b)" noemt twee werken van dezelfde auteur.
      for (const year of pieces.slice(yearIndex).filter((piece) => YEAR_ONLY.test(piece))) {
        addCitation(list, previousName, year);
      }
    }
  }
}

function fromNarrative(text: string, list: CitationDraft[]) {
  const pattern =
    /\b([A-ZÀ-Ý][\p{L}’'.-]*(?:\s+[\p{L}’'.-]+){0,5})\s*\(((?:(?:19|20)\d{2}[a-z]?|z\.d\.|s\.d\.)(?:,\s*(?:(?:19|20)\d{2}[a-z]?))*)/gu;
  for (const match of text.matchAll(pattern)) {
    // "Jansen (2020a, 2020b)" noemt twee werken van dezelfde auteur.
    for (const year of match[2].split(',').map((piece) => piece.trim())) {
      addCitation(list, match[1], year);
    }
  }
}

/** Haalt alle verwijzingen uit de tekst die een naam en een jaar hebben. */
export function textCitations(text: string): TextCitation[] {
  const list: CitationDraft[] = [];
  if (!text.trim()) return list;
  fromParentheses(text, list);
  fromNarrative(text, list);
  return list.map(({ label, name, year }) => ({ label, name, year }));
}

function matchesName(citationName: string, surname: string): boolean {
  const haystack = fold(citationName);
  const needle = fold(surname);
  if (!haystack || !needle) return false;
  if (needle.length < 4) return haystack.split(' ').includes(needle);
  return haystack.includes(needle);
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
  /** Alle achternamen van de regel, niet alleen de eerste. */
  surnames: string[];
  year: string;
};

function identityOf(entry: ListEntry): Identity {
  const cite = citeFromPlain(entry.plain);
  const surnames = parseAuthors(cite.author)
    .map((author) => author.surname.trim())
    .filter(Boolean);
  if (surnames.length === 0 && entry.sortKey) surnames.push(entry.sortKey);
  return { surnames, year: cite.year };
}

/** Hoeveel achternamen van de regel de tekst noemt. */
function namedCount(citationName: string, surnames: string[]): number {
  return surnames.filter((surname) => matchesName(citationName, surname)).length;
}

function sameSource(citation: TextCitation, item: Identity): boolean {
  if (!matchesYear(citation.year, item.year)) return false;
  // Bij twee auteurs horen beide namen in de tekst te staan.
  if (item.surnames.length === 2) return namedCount(citation.name, item.surnames) === 2;
  return namedCount(citation.name, item.surnames) > 0;
}

export type Coverage = {
  citations: TextCitation[];
  /** Verwijzingen in de tekst zonder regel in de lijst. */
  missingInList: MissingCitation[];
  /** Verwijzingen die maar één van de twee auteurs noemen. */
  partial: PartialCitation[];
  /** Regels in de lijst die nergens in de tekst staan. */
  missingInText: ListEntry[];
};

export function checkCoverage(text: string, entries: ListEntry[]): Coverage {
  const citations = textCitations(text);
  const identities = entries.map((entry) => ({ entry, ...identityOf(entry) }));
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
    const nameMatch = identities.find((item) =>
      item.surnames.some((surname) => matchesName(citation.name, surname)),
    );
    const hint = nameMatch?.year ? `staat in je lijst met ${nameMatch.year}` : undefined;
    missingInList.push({ ...citation, hint });
  }

  const missingInText = identities
    .filter((item) => !used.has(item.entry.id))
    .map((item) => item.entry);

  return { citations, missingInList, partial, missingInText };
}
