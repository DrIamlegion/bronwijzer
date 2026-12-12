/**
 * Zoeken in de tekst van geüploade PDF's. De pagina-index blijft in het
 * geheugen van de browser. De app schrijft niets naar de schijf en stuurt
 * niets naar een server.
 */

export type SourcePdf = {
  id: string;
  name: string;
  /** Platte tekst per pagina, op index 0 voor pagina 1. */
  pages: string[];
  /** Dezelfde pagina's, klaar om in te zoeken. */
  search: string[];
};

export type PdfHit = {
  fileName: string;
  page: number;
};

/**
 * Maakt tekst vergelijkbaar: kleine letters, geen leestekens en één spatie
 * tussen de woorden. Ook een afgebroken woord over een regel heen wordt één woord.
 */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFC')
    .replace(/\u00AD/g, '')
    .replace(/(\p{L})-\s*\n\s*(\p{Ll})/gu, '$1$2')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Bouwt de zoekindex voor één PDF. */
export function indexPdf(id: string, name: string, pages: string[]): SourcePdf {
  return { id, name, pages, search: pages.map(normalizeForSearch) };
}

/**
 * De stukken tekst die we in de bron zoeken. Een citaat tussen
 * aanhalingstekens gaat voor. Anders zoeken we de hele zin, zonder de
 * verwijzing aan het eind.
 */
export function phrasesFor(sentence: string): string[] {
  const withoutCitation = sentence
    .replace(/\s*\([^()]*(?:19|20)\d{2}[a-z]?[^()]*\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const doubleQuoted = [...withoutCitation.matchAll(/[“"„]([^“”"]{12,})[”"”]/g)].map(
    (match) => match[1],
  );
  const singleQuoted = [...withoutCitation.matchAll(/(?:^|[\s(])['‘]([^'’]{12,})['’]/g)].map(
    (match) => match[1],
  );
  const candidates = [...doubleQuoted, ...singleQuoted, withoutCitation];
  return [...new Set(candidates.map(normalizeForSearch).filter((item) => item.length >= 12))];
}

/** Zoekt een citaat of frase in alle pagina's van alle bron-PDF's. */
export function findInPdfs(pdfs: SourcePdf[], sentence: string): PdfHit | null {
  if (pdfs.length === 0) return null;
  const phrases = phrasesFor(sentence);
  if (phrases.length === 0) return null;

  for (const pdf of pdfs) {
    for (const phrase of phrases) {
      const pageIndex = pdf.search.findIndex((page) => page.includes(phrase));
      if (pageIndex >= 0) return { fileName: pdf.name, page: pageIndex + 1 };
    }
  }
  return null;
}
