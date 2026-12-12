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
export type FoundProvider = 'OpenAlex' | 'Crossref' | 'Wikipedia' | 'Paginabron' | 'OpenLibrary';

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
  (
    'de het een en of maar dat die deze dit is zijn was waren wordt worden werd werden in op aan van voor met bij om te als dan ook nog niet wel er hij zij wij je jij u we ze zich naar door uit over onder tussen tot per sinds steeds meer veel vaak ' +
    'blijkt blijken toont tonen laat laten zien volgens onderzoek studies studie cijfers resultaten concludeert concluderen ongeveer rond bijna ruim kwart helft aantal mensen jaar jaren nieuw nieuwe grote kleine heeft hebben gebruikt gebruiken ' +
    'leveren leverde stijgt daalt procent tien twintig dertig veertig vijftig zestig zeventig tachtig negentig honderd duizend miljoen miljard nederland nederlandse ' +
    'moet moeten kan kunnen wil willen gaat gaan doen doet bieden biedt staat staan zag ziet ervaart ervaren ' +
    'beter slechter ooit minder extra sterk zwak groter worden blijven lijkt lijken'
  ).split(' '),
);

/** Woorden die alleen een organisatie noemen, niet het onderwerp van de zin. */
const INSTITUTION_WORDS = new Set([
  'universiteit',
  'hogeschool',
  'faculteit',
  'instituut',
  'onderzoeksinstituut',
  'planbureau',
  'college',
]);

/**
 * Engelse woorden voor veelvoorkomende vakbegrippen. OpenAlex en Crossref
 * staan vol Engelse titels; zonder deze woorden mist de zoeker ze.
 */
const ENGLISH: Record<string, string> = {
  jongeren: 'youth',
  jongere: 'youth',
  jeugd: 'youth',
  ouderen: 'elderly',
  oudere: 'elderly',
  kinderen: 'children',
  kind: 'child',
  studenten: 'students',
  student: 'student',
  onderwijs: 'education',
  opleiding: 'education',
  scholen: 'schools',
  school: 'school',
  leren: 'learning',
  sociale: 'social',
  sociaal: 'social',
  media: 'media',
  gezondheid: 'health',
  zorg: 'care',
  eenzaamheid: 'loneliness',
  werk: 'work',
  werkloosheid: 'unemployment',
  inkomen: 'income',
  economie: 'economy',
  economische: 'economic',
  groei: 'growth',
  online: 'online',
  internet: 'internet',
  digitaal: 'digital',
  digitale: 'digital',
  vaardigheden: 'skills',
  technologie: 'technology',
  koopt: 'buying',
  kopen: 'buying',
  koopgedrag: 'buying',
  winkelen: 'shopping',
  aankopen: 'purchases',
  verkoop: 'sales',
  markt: 'market',
  prijs: 'price',
  prijzen: 'prices',
  overheid: 'government',
  gemeenten: 'municipalities',
  gemeente: 'municipality',
  beleid: 'policy',
  politiek: 'politics',
  verkiezingen: 'elections',
  klimaat: 'climate',
  klimaatverandering: 'climate',
  energie: 'energy',
  energierekening: 'energy',
  duurzaam: 'sustainable',
  duurzame: 'sustainable',
  milieu: 'environment',
  vervoer: 'transport',
  mobiliteit: 'mobility',
  wonen: 'housing',
  woning: 'housing',
  woningmarkt: 'housing',
  huizen: 'housing',
  huishoudens: 'households',
  huur: 'rent',
  bevolking: 'population',
  migratie: 'migration',
  vergrijzing: 'ageing',
  vrouwen: 'women',
  vrouw: 'woman',
  mannen: 'men',
  sport: 'sport',
  bewegen: 'exercise',
  voeding: 'nutrition',
  voedsel: 'food',
  alcohol: 'alcohol',
  roken: 'smoking',
  slaap: 'sleep',
  slapen: 'sleep',
  stress: 'stress',
  prestatiedruk: 'pressure',
  mentale: 'mental',
  psychische: 'mental',
  depressie: 'depression',
  communicatie: 'communication',
  nieuws: 'news',
  journalistiek: 'journalism',
  privacy: 'privacy',
  veiligheid: 'safety',
  criminaliteit: 'crime',
  taal: 'language',
  lezen: 'reading',
  schrijven: 'writing',
  laaggeletterden: 'literacy',
  cultuur: 'culture',
  kunst: 'art',
  muziek: 'music',
  ontwikkeling: 'development',
  verandering: 'change',
  veranderd: 'change',
  effect: 'effect',
  invloed: 'influence',
  oorzaak: 'cause',
  verwachting: 'expectation',
  toekomst: 'future',
  trend: 'trend',
  samenwerking: 'cooperation',
  netwerk: 'network',
  familie: 'family',
  gezin: 'family',
  relaties: 'relationships',
  stad: 'city',
  steden: 'cities',
  regio: 'region',
  cursussen: 'courses',
  scholing: 'training',
  vrijwilligers: 'volunteers',
  democratie: 'democracy',
  vertrouwen: 'trust',
  geluk: 'wellbeing',
  welzijn: 'wellbeing',
};

/** Vertaalt de Nederlandse zoekwoorden naar het Engels. Onbekend blijft weg. */
export function englishWords(words: string[]): string[] {
  const out: string[] = [];
  for (const word of words) {
    const mapped = ENGLISH[word.toLowerCase()];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out.slice(0, 4);
}

/**
 * Haalt de kernwoorden uit een zin: geen lidwoorden, geen getallen en geen
 * holle woorden als "onderzoek" of "blijkt". Vier woorden is genoeg; meer
 * woorden maken de treffers van de API's juist slechter.
 */
export function contentWords(sentence: string): string[] {
  const cleaned = sentence
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[“”"„'‘’]/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ');

  const words = cleaned
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .filter((word) => !/^\d+$/.test(word))
    .filter((word) => !STOPWORDS.has(word.toLowerCase()))
    .filter((word) => !INSTITUTION_WORDS.has(word.toLowerCase()))
    .filter((word) => !/^[A-Z]{2,5}$/.test(word))
    .filter((word, index) => index === 0 || !/^[A-Z]/.test(word));

  return [...new Set(words)].slice(0, 4);
}

/** Maakt van een zin een korte zoekterm voor de bron-API's. */
export function searchQuery(sentence: string): string {
  const words = contentWords(sentence);
  return words.length > 0 ? words.join(' ') : sentence.slice(0, 80).trim();
}

const MIN_STEM = 4;

function stemHits(haystack: string, words: string[]): number {
  // Elk woord in de titel moet met de stam beginnen. "community" is dan geen
  // treffer meer voor "municipalities".
  const tokens = haystack
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const stems = words.map((word) => word.toLowerCase().slice(0, MIN_STEM));
  return new Set(stems.filter((stem) => tokens.some((token) => token.startsWith(stem)))).size;
}

/**
 * Hoeveel van de zoekwoorden staan in de titel (zwaar) en in de bron zelf?
 * De beste taalgroep telt: Nederlands of Engels.
 */
function relevanceOf(
  source: FoundSource,
  groups: string[][],
): { score: number; titleHits: number } {
  const best = (haystack: string) =>
    Math.max(0, ...groups.map((group) => stemHits(haystack, group)));
  const titleHits = best(source.title);
  const containerHits = best(`${source.container ?? ''} ${source.publisher ?? ''}`);
  return { score: titleHits * 2 + containerHits, titleHits };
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
      italic(clean(found.title).replace(/[.?!]$/, '')),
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
  )}&rows=8&select=DOI,title,author,issued,container-title,type,URL,publisher,volume,issue,page`;
  const data = await getJson(url, signal);
  return (data.message?.items ?? [])
    .map(fromCrossref)
    .filter((item: FoundSource | null): item is FoundSource => Boolean(item));
}

async function searchOpenAlex(query: string, signal?: AbortSignal) {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    query,
  )}&per-page=8&select=id,doi,display_name,publication_year,type,authorships,primary_location,biblio`;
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
  const words = query.split(/\s+/).filter(Boolean);
  const english = englishWords(words);
  // Alleen een tweede zoekactie als minstens twee woorden vertaald zijn.
  const translated = english.length >= 2;
  const terms = translated ? [query, english.join(' ')] : [query];

  const calls = terms.flatMap((term) => [
    searchCrossref(term, signal).catch(() => {
      errors.push('Crossref reageerde niet.');
      return [] as FoundSource[];
    }),
    searchOpenAlex(term, signal).catch(() => {
      errors.push('OpenAlex reageerde niet.');
      return [] as FoundSource[];
    }),
    searchWikipedia(term, signal).catch(() => {
      errors.push('Wikipedia reageerde niet.');
      return [] as FoundSource[];
    }),
  ]);
  const found = (await Promise.all(calls)).flat();

  // Een treffer moet echt over de zoekwoorden gaan. Een los woord in de titel
  // is te weinig: dan kwam er een artikel uit 1982 bij een zin over het CBS.
  const dutchHits = words.length <= 1 ? 1 : 2;
  const englishHits = Math.min(3, english.length);

  const ranked = dedupe(found)
    .map((source) => {
      const dutch = relevanceOf(source, [words]);
      const englishScore = translated ? relevanceOf(source, [english]) : null;
      const dutchOk = dutch.titleHits >= dutchHits;
      const englishOk = englishScore !== null && englishScore.titleHits >= englishHits;
      if (!dutchOk && !englishOk) return null;
      const best =
        englishScore !== null && englishOk && (!dutchOk || englishScore.score > dutch.score)
          ? englishScore
          : dutch;
      return { source, score: best.score, titleHits: best.titleHits };
    })
    .filter(
      (item): item is { source: FoundSource; score: number; titleHits: number } => item !== null,
    )
    .sort(
      (a, b) =>
        b.score - a.score || (Number(b.source.year) || 0) - (Number(a.source.year) || 0),
    );

  // Hooguit twee treffers per systeem, zodat de lijst gemengd blijft.
  const picked: FoundSource[] = [];
  const perProvider = new Map<string, number>();
  for (const item of ranked) {
    if (picked.length === 3) break;
    const used = perProvider.get(item.source.provider) ?? 0;
    if (used >= 2) continue;
    perProvider.set(item.source.provider, used + 1);
    picked.push(item.source);
  }

  return { results: picked, errors: [...new Set(errors)] };
}

/* --------------------------- DOI en webadres ---------------------------- */

export type LookupResult = { found: FoundSource; note: string };

const DOI_PATTERN = /^(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i;

/** Een ISBN heeft 10 of 13 tekens, met of zonder streepjes. */
export function isIsbn(value: string): boolean {
  const cleaned = clean(value).replace(/^isbn[\s:-]*/i, '').replace(/[\s-]/g, '');
  return /^(?:\d{9}[\dX]|\d{13})$/i.test(cleaned);
}

/** Het eerste webadres of DOI in een zin, of een lege tekst. */
export function linkInText(sentence: string): string {
  const doi = /\b10\.\d{4,9}\/[^\s,;)"”']+/i.exec(sentence);
  if (doi) return doi[0];
  const url = /https?:\/\/[^\s,;)"”']+/i.exec(sentence);
  return url ? url[0] : '';
}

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

/** Haalt boekgegevens op bij OpenLibrary met een ISBN-10 of ISBN-13. */
async function lookupIsbn(isbn: string): Promise<LookupResult> {
  const data = await getJson(`https://openlibrary.org/isbn/${encodeURIComponent(isbn)}.json`).catch(
    () => null,
  );
  const title = clean(data?.title);
  if (!data || !title) throw new Error('Dit ISBN is niet gevonden. Controleer het nummer.');

  const keys: string[] = (data.authors ?? [])
    .map((author: Json) => clean(author.author?.key ?? author.key))
    .filter(Boolean)
    .slice(0, 6);
  const people = await Promise.all(
    keys.map((key) =>
      getJson(`https://openlibrary.org${key}.json`)
        .then((person) => splitName(clean(person.name)))
        .catch(() => null),
    ),
  );
  const authors = people.filter((author): author is FoundAuthor => Boolean(author?.family));

  const found: FoundSource = {
    key: `isbn-${isbn}`,
    provider: 'OpenLibrary',
    title,
    authors,
    year: toYear(data.publish_date ?? data.first_publish_date),
    url: `https://openlibrary.org/isbn/${isbn}`,
    kind: 'book',
    publisher: clean((data.publishers ?? [])[0]),
  };
  return { found, note: 'Gegevens overgenomen van OpenLibrary. Controleer de druk en het jaar.' };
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

/** Haalt titel, auteur en jaar op uit een DOI, webadres of ISBN. */
export async function fetchMetadata(input: string): Promise<LookupResult> {
  const value = input.trim();
  if (!value) throw new Error('Plak eerst een DOI, webadres of ISBN.');

  if (isIsbn(value)) return lookupIsbn(value.replace(/^isbn[\s:-]*/i, '').replace(/[\s-]/g, ''));

  const doiMatch = DOI_PATTERN.exec(value);
  if (doiMatch) return lookupDoi(doiMatch[1]);

  let url: URL;
  try {
    url = new URL(value.startsWith('http') ? value : `https://${value}`);
  } catch {
    throw new Error('Dit lijkt geen DOI, webadres of ISBN te zijn.');
  }

  if (/(^|\.)wikipedia\.org$/i.test(url.hostname)) {
    const wiki = await lookupWikipedia(url);
    if (wiki) return wiki;
  }

  return lookupPage(url.href);
}
