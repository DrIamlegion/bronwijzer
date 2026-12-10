import {
  authorBlockDot,
  clean,
  endDot,
  italic,
  parseAuthors,
  runs,
  sortKeyOf,
  todayNl,
  yearLabel,
} from './apa';
import type { SampleSource } from './apa';
import type { Run } from './types';

export type FoundKind = 'article' | 'book' | 'chapter' | 'report' | 'web';
export type FoundProvider = 'OpenAlex' | 'Crossref' | 'Wikipedia' | 'Paginabron';

export type FoundAuthor = { family: string; given: string };

export type FoundSource = {
  key: string;
  provider: FoundProvider;
  title: string;
  authors: FoundAuthor[];
  year: string;
  url: string;
  doi?: string;
  kind: FoundKind;
  container?: string;
  publisher?: string;
  volume?: string;
  issue?: string;
  pages?: string;
};

export type SearchOutcome = { results: FoundSource[]; errors: string[] };

const STOPWORDS = new Set(
  'de het een en of maar dat die deze dit is zijn was waren wordt worden werd werden in op aan van voor met bij om te als dan ook nog niet wel er hij zij wij je jij u we ze zich naar door uit over onder tussen tot per sinds steeds meer veel vaak'.split(
    ' ',
  ),
);

/** Maakt van een zin een korte zoekterm voor de bron-API's. */
export function searchQuery(sentence: string): string {
  const cleaned = sentence
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[“”"„'‘’]/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ');

  const words = cleaned
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word.toLowerCase()));

  const unique = [...new Set(words)].slice(0, 9);
  return unique.length > 0 ? unique.join(' ') : sentence.slice(0, 80).trim();
}

function splitName(display: string): FoundAuthor {
  const tokens = display.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { family: '', given: '' };
  const particle = tokens.findIndex(
    (token, index) =>
      index > 0 &&
      index < tokens.length - 1 &&
      /^(van|von|de|der|den|ten|ter|la|le|di|da|dos|del)$/i.test(token),
  );
  const surnameStart = particle > 0 ? particle : tokens.length - 1;
  return {
    family: tokens.slice(surnameStart).join(' '),
    given: tokens.slice(0, surnameStart).join(' '),
  };
}

function initialsOf(given: string): string {
  const tokens = given
    .replace(/\./g, '. ')
    .split(/\s+/)
    .filter((token) => token && !/^(van|von|de|der|den|ten|ter|la|le|di|da|dos|del)$/i.test(token));
  return tokens.map((token) => `${token[0].toUpperCase()}.`).join(' ');
}

/** Auteurs in de vorm "De Vries, J.; Jansen, P." */
export function authorsOf(found: FoundSource): string {
  return found.authors
    .filter((author) => author.family)
    .map((author) => {
      const initials = initialsOf(author.given);
      return initials ? `${author.family}, ${initials}` : author.family;
    })
    .join('; ');
}

export function authorsLabel(found: FoundSource): string {
  const names = found.authors.map((author) => author.family).filter(Boolean);
  if (names.length === 0) return found.publisher ?? 'Onbekende auteur';
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 2).join(', ')} e.a.`;
}

export function linkedUrl(found: FoundSource): string {
  if (found.url) return found.url;
  if (found.doi) return `https://doi.org/${found.doi.replace(/^https?:\/\/doi\.org\//, '')}`;
  return '';
}

/** Bouwt een APA-lijstregel plus de gegevens voor de in-tekstverwijzing. */
export function buildFoundReference(found: FoundSource): {
  runs: Run[];
  sortKey: string;
  cite: SampleSource;
} {
  const authors = parseAuthors(authorsOf(found));
  const year = yearLabel(found.year === 'z.d.' ? '' : found.year);
  const title = clean(found.title) || '[Titel van de bron]';
  const link = linkedUrl(found);
  const sortKey = sortKeyOf(authors, title);
  const cite: SampleSource = {
    author: authorsOf(found),
    year: found.year === 'z.d.' ? '' : found.year,
    title,
    page: '',
  };

  const lead = `${authorBlockDot(authors)} (${year}). `;
  let reference: Run[];

  if (found.kind === 'article') {
    const journal = clean(found.container);
    const volume = clean(found.volume);
    const issue = clean(found.issue);
    const pages = clean(found.pages).replace(/-/g, '–');
    reference = runs(
      lead,
      endDot(title),
      journal ? ' ' : '',
      journal ? italic(volume ? `${journal}, ${volume}` : journal) : '',
      issue ? `(${issue})` : '',
      pages ? `, ${pages}` : '',
      journal ? '. ' : '',
      link,
    );
  } else if (found.kind === 'web') {
    reference = runs(
      lead,
      italic(title),
      found.container ? `. ${found.container}` : '',
      link
        ? year === 'z.d.'
          ? `. Geraadpleegd op ${todayNl()}, van ${link}`
          : `. ${link}`
        : '.',
    );
  } else {
    reference = runs(
      lead,
      italic(title),
      found.publisher ? `. ${found.publisher}` : '',
      link ? `. ${link}` : '.',
    );
  }

  return { runs: reference, sortKey, cite };
}

type Json = Record<string, any>;

async function getJson(url: string, signal?: AbortSignal): Promise<Json> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Json;
}

function toYear(value: unknown): string {
  const text = String(value ?? '');
  const match = /(19|20)\d{2}/.exec(text);
  return match ? match[0] : 'z.d.';
}

function crossrefKind(type: string): FoundKind {
  if (type === 'journal-article' || type === 'posted-content' || type === 'proceedings-article') {
    return 'article';
  }
  if (type === 'book' || type === 'monograph' || type === 'edited-book') return 'book';
  if (type === 'book-chapter' || type === 'reference-entry') return 'chapter';
  if (type === 'report' || type === 'standard') return 'report';
  return 'web';
}

function fromCrossref(item: Json): FoundSource | null {
  const title = clean(item.title?.[0]);
  if (!title) return null;
  const authors: FoundAuthor[] = (item.author ?? [])
    .map((author: Json) =>
      author.family
        ? { family: clean(author.family), given: clean(author.given) }
        : splitName(clean(author.name)),
    )
    .filter((author: FoundAuthor) => author.family);
  const type = clean(item.type);
  const doi = clean(item.DOI);
  return {
    key: `crossref-${doi || title}`,
    provider: 'Crossref',
    title,
    authors,
    year: toYear(item.issued?.['date-parts']?.[0]?.[0]),
    url: doi ? `https://doi.org/${doi}` : clean(item.URL),
    doi,
    kind: crossrefKind(type),
    container: clean(item['container-title']?.[0]),
    publisher: clean(item.publisher),
    volume: clean(item.volume),
    issue: clean(item.issue),
    pages: clean(item.page),
  };
}

function openAlexKind(type: string): FoundKind {
  if (type === 'article' || type === 'review' || type === 'preprint') return 'article';
  if (type === 'book' || type === 'dissertation' || type === 'monograph') return 'book';
  if (type === 'report') return 'report';
  return 'web';
}

function fromOpenAlex(work: Json): FoundSource | null {
  const title = clean(work.display_name ?? work.title);
  if (!title) return null;
  const authors: FoundAuthor[] = (work.authorships ?? [])
    .map((authorship: Json) =>
      splitName(clean(authorship.raw_author_name ?? authorship.author?.display_name)),
    )
    .filter((author: FoundAuthor) => author.family);
  const doi = clean(work.doi).replace(/^https?:\/\/doi\.org\//, '');
  const landing = clean(work.primary_location?.landing_page_url);
  return {
    key: `openalex-${clean(work.id) || doi || title}`,
    provider: 'OpenAlex',
    title,
    authors,
    year: toYear(work.publication_year),
    url: doi ? `https://doi.org/${doi}` : landing,
    doi: doi || undefined,
    kind: openAlexKind(clean(work.type)),
    container: clean(work.primary_location?.source?.display_name),
    volume: clean(work.biblio?.volume),
    issue: clean(work.biblio?.issue),
    pages:
      clean(work.biblio?.first_page) && clean(work.biblio?.last_page)
        ? `${clean(work.biblio.first_page)}-${clean(work.biblio.last_page)}`
        : clean(work.biblio?.first_page),
  };
}

function fromWikipedia(title: string, url: string): FoundSource {
  return {
    key: `wikipedia-${title}`,
    provider: 'Wikipedia',
    title,
    authors: [{ family: 'Wikipedia', given: '' }],
    year: 'z.d.',
    url,
    kind: 'web',
    container: 'Wikipedia',
  };
}

async function searchCrossref(query: string, signal?: AbortSignal) {
  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
    query,
  )}&rows=5&select=DOI,title,author,issued,container-title,type,URL,publisher,volume,issue,page`;
  const data = await getJson(url, signal);
  return (data.message?.items ?? [])
    .map(fromCrossref)
    .filter((item: FoundSource | null): item is FoundSource => Boolean(item));
}

async function searchOpenAlex(query: string, signal?: AbortSignal) {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    query,
  )}&per-page=5&select=id,doi,display_name,publication_year,type,authorships,primary_location,biblio`;
  const data = await getJson(url, signal);
  return (data.results ?? [])
    .map(fromOpenAlex)
    .filter((item: FoundSource | null): item is FoundSource => Boolean(item));
}

async function searchWikipedia(query: string, signal?: AbortSignal) {
  const url = `https://nl.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query,
  )}&srlimit=3&format=json&origin=*`;
  const data = await getJson(url, signal);
  return (data.query?.search ?? []).map((hit: Json) =>
    fromWikipedia(
      clean(hit.title),
      `https://nl.wikipedia.org/wiki/${encodeURIComponent(clean(hit.title).replace(/ /g, '_'))}`,
    ),
  );
}

function dedupe(results: FoundSource[]): FoundSource[] {
  const seen = new Set<string>();
  return results.filter((item) => {
    const key = (item.doi || item.title).toLowerCase().replace(/\W+/g, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Zoekt in de drie openbare API's en mengt de uitkomsten. */
export async function searchSources(
  query: string,
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const errors: string[] = [];
  const [crossref, openalex, wikipedia] = await Promise.all([
    searchCrossref(query, signal).catch(() => {
      errors.push('Crossref reageerde niet.');
      return [] as FoundSource[];
    }),
    searchOpenAlex(query, signal).catch(() => {
      errors.push('OpenAlex reageerde niet.');
      return [] as FoundSource[];
    }),
    searchWikipedia(query, signal).catch(() => {
      errors.push('Wikipedia reageerde niet.');
      return [] as FoundSource[];
    }),
  ]);

  // Om en om, zodat elk systeem aan bod komt.
  const mixed: FoundSource[] = [];
  const queues = [crossref, openalex, wikipedia];
  for (let index = 0; index < 5; index += 1) {
    for (const queue of queues) {
      if (queue[index]) mixed.push(queue[index]);
    }
  }

  return { results: dedupe(mixed).slice(0, 3), errors };
}

/* --------------------------- DOI en webadres ---------------------------- */

export type LookupResult = { found: FoundSource; note: string };

const DOI_PATTERN = /^(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i;

function fromCrossrefResponse(item: Json): FoundSource | null {
  return fromCrossref(item);
}

async function lookupDoi(doi: string): Promise<LookupResult> {
  const crossref = await getJson(`https://api.crossref.org/works/${doi}`).catch(() => null);
  const fromCrossrefData = crossref ? fromCrossrefResponse(crossref.message ?? {}) : null;
  if (fromCrossrefData) {
    return { found: fromCrossrefData, note: 'Gegevens overgenomen van Crossref.' };
  }

  const openalex = await getJson(
    `https://api.openalex.org/works/${encodeURIComponent(`https://doi.org/${doi}`)}`,
  ).catch(() => null);
  const fromOpenAlexData = openalex ? fromOpenAlex(openalex) : null;
  if (fromOpenAlexData) {
    return { found: fromOpenAlexData, note: 'Gegevens overgenomen van OpenAlex.' };
  }

  throw new Error('Deze DOI is niet gevonden. Controleer het nummer.');
}

async function lookupWikipedia(url: URL): Promise<LookupResult | null> {
  const match = /^\/wiki\/(.+)$/.exec(url.pathname);
  if (!match) return null;
  const title = decodeURIComponent(match[1]).replace(/_/g, ' ');
  const host = url.hostname.replace('.m.wikipedia.org', '.wikipedia.org');
  let summary: Json | null = null;
  try {
    summary = await getJson(
      `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    );
  } catch {
    summary = null;
  }
  const found = fromWikipedia(
    clean(summary?.title) || title,
    clean(summary?.content_urls?.desktop?.page) || url.href,
  );
  return { found, note: 'Gegevens overgenomen van Wikipedia.' };
}

function metaContent(doc: Document, names: string[]): string {
  for (const name of names) {
    const element = doc.querySelector(
      `meta[name="${name}"],meta[property="${name}"],meta[itemprop="${name}"]`,
    );
    const content = clean(element?.getAttribute('content') ?? '');
    if (content) return content;
  }
  return '';
}

async function lookupPage(url: string): Promise<LookupResult> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: 'text/html' } });
  } catch {
    throw new Error(
      'Deze website staat uitlezen vanuit je browser niet toe. Zoek de titel via de bronzoeker of plak een DOI.',
    );
  }
  if (!response.ok) {
    throw new Error(`De pagina gaf geen inhoud terug (fout ${response.status}).`);
  }
  const type = response.headers.get('content-type') ?? '';
  if (!type.includes('html')) {
    throw new Error('Dit adres is geen webpagina met leesbare gegevens.');
  }

  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const title =
    metaContent(doc, ['citation_title', 'og:title', 'twitter:title']) ||
    clean(doc.querySelector('title')?.textContent ?? '');
  if (!title) throw new Error('Op deze pagina is geen titel gevonden.');

  const authors = [...doc.querySelectorAll('meta[name="citation_author"]')]
    .map((element) => splitName(clean(element.getAttribute('content') ?? '')))
    .filter((author) => author.family);

  const site = metaContent(doc, ['og:site_name']) || urlObject(url).hostname.replace(/^www\./, '');
  const rawDate =
    metaContent(doc, ['citation_publication_date', 'article:published_time', 'citation_date']) ||
    metaContent(doc, ['datePublished', 'og:updated_time']);
  const found: FoundSource = {
    key: `page-${url}`,
    provider: 'Paginabron',
    title,
    authors: authors.length > 0 ? authors : [{ family: site, given: '' }],
    year: rawDate ? toYear(rawDate) : 'z.d.',
    url,
    kind: 'web',
    container: site,
  };
  return { found, note: 'Gegevens uit de paginabron gehaald.' };
}

function urlObject(value: string): URL {
  return new URL(value);
}

/** Haalt titel, auteur en jaar op uit een DOI of webadres. */
export async function fetchMetadata(input: string): Promise<LookupResult> {
  const value = input.trim();
  if (!value) throw new Error('Plak eerst een DOI of webadres.');

  const doiMatch = DOI_PATTERN.exec(value);
  if (doiMatch) return lookupDoi(doiMatch[1]);

  let url: URL;
  try {
    url = new URL(value.startsWith('http') ? value : `https://${value}`);
  } catch {
    throw new Error('Dit lijkt geen DOI of webadres te zijn.');
  }

  if (/(^|\.)wikipedia\.org$/i.test(url.hostname)) {
    const wiki = await lookupWikipedia(url);
    if (wiki) return wiki;
  }

  return lookupPage(url.href);
}
