import { citeFromPlain, parseAuthors } from './apa';
import type { ListEntry } from './types';

/**
 * Controle of de verwijzingen in de tekst en de regels in de literatuurlijst
 * bij elkaar passen. De app herkent een verwijzing aan de achternaam en het
 * jaartal. Dat is niet waterdicht: de gebruiker moet het zelf nalezen.
 */

export type TextCitation = { label: string; name: string; year: string };

const YEAR_ONLY = /^(?:(?:19|20)\d{2}[a-z]?|z\.d\.)$/i;

/** Woorden die vaak voor een auteursnaam staan, maar er niet bij horen. */
const LEAD_IN =
  /^(?:zie\s+ook|zie|vgl\.?|vergelijk|bijvoorbeeld|bijv\.?|zoals|volgens|uit|in|bij|aldus|het\s+rapport\s+van|het\s+onderzoek\s+van|onderzoek\s+van|rapport\s+van|de\s+cijfers\s+van)\s+/i;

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
  return name;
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
    for (const part of match[1].split(';')) {
      const pieces = part.split(',').map((piece) => piece.trim());
      const yearIndex = pieces.findIndex((piece) => YEAR_ONLY.test(piece));
      if (yearIndex <= 0) continue;
      addCitation(list, pieces.slice(0, yearIndex).join(', '), pieces[yearIndex]);
    }
  }
}

function fromNarrative(text: string, list: CitationDraft[]) {
  const pattern =
    /\b([A-ZÀ-Ý][\p{L}’'.-]*(?:\s+[\p{L}’'.-]+){0,5})\s*\(((?:19|20)\d{2}[a-z]?|z\.d\.)/gu;
  for (const match of text.matchAll(pattern)) {
    addCitation(list, match[1], match[2]);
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

function matchesYear(citationYear: string, entryYear: string): boolean {
  const a = /\d{4}/.exec(citationYear)?.[0] ?? '';
  const b = /\d{4}/.exec(entryYear)?.[0] ?? '';
  if (!a || !b) return true;
  return a === b;
}

function identityOf(entry: ListEntry): { surname: string; year: string } {
  const cite = citeFromPlain(entry.plain);
  const surname = parseAuthors(cite.author)[0]?.surname || entry.sortKey;
  return { surname, year: cite.year };
}

export type Coverage = {
  citations: TextCitation[];
  /** Verwijzingen in de tekst zonder regel in de lijst. */
  missingInList: TextCitation[];
  /** Regels in de lijst die nergens in de tekst staan. */
  missingInText: ListEntry[];
};

export function checkCoverage(text: string, entries: ListEntry[]): Coverage {
  const citations = textCitations(text);
  const identities = entries.map((entry) => ({ entry, ...identityOf(entry) }));

  const missingInList = citations.filter(
    (citation) =>
      !identities.some(
        (item) =>
          matchesName(citation.name, item.surname) && matchesYear(citation.year, item.year),
      ),
  );

  const missingInText = identities
    .filter(
      (item) =>
        !citations.some(
          (citation) =>
            matchesName(citation.name, item.surname) && matchesYear(citation.year, item.year),
        ),
    )
    .map((item) => item.entry);

  return { citations, missingInList, missingInText };
}
