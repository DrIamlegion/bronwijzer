export type SentenceKind =
  | 'plain'
  | 'quote'
  | 'claim'
  | 'paraphrase'
  | 'incomplete'
  | 'url'
  | 'period'
  | 'ampersand'
  | 'enInside'
  | 'firstnames'
  | 'year'
  | 'ok';

/** Drie kleurgroepen: actie nodig, bron aanbevolen, compleet. */
export type KindGroup = 'action' | 'recommend' | 'complete';

export function groupOf(kind: SentenceKind): KindGroup | null {
  switch (kind) {
    case 'quote':
    case 'incomplete':
    case 'url':
    case 'period':
    case 'ampersand':
    case 'enInside':
    case 'firstnames':
    case 'year':
      return 'action';
    case 'claim':
    case 'paraphrase':
      return 'recommend';
    case 'ok':
      return 'complete';
    default:
      return null;
  }
}

export type Sentence = {
  id: number;
  text: string;
  kind: SentenceKind;
  flagged: boolean;
};

export type Advice = {
  id: string;
  sentenceId: number;
  kind: Exclude<SentenceKind, 'plain' | 'ok'>;
  group: Exclude<KindGroup, 'complete'>;
  badge: string;
  reason: string;
  hint: string;
  severity: number;
  /** De zin heeft al een verwijzing in de tekst, maar die is niet compleet. */
  hasCitation: boolean;
  /** Een citaat van 40 woorden of meer hoort een blokcitaat te zijn. */
  blockQuote?: boolean;
  /** De punt staat vóór de bronvermelding in plaats van erna. */
  periodBeforeCitation?: boolean;
  /** Een & tussen twee namen buiten haakjes. */
  ampersand?: boolean;
  /** “en” tussen twee auteurs binnen haakjes. */
  enInside?: boolean;
  /** Uitgeschreven voornamen in een verwijzing. */
  firstNames?: boolean;
};

export type Paragraph = { sentences: Sentence[] };

export type Analysis = {
  paragraphs: Paragraph[];
  advices: Advice[];
  stats: { words: number; sentences: number; flagged: number; ok: number };
  truncated: number;
};

const CITATION_PAREN = /\([^()]*?(?:19|20)\d{2}[a-z]?(?:[^()]*?)\)/;
const CITATION_NARR =
  /\b[A-ZÀ-Ý][\wÀ-ÿ’'.-]+(?:\s+et\s+al\.|\s+en\s+[A-ZÀ-Ý][\wÀ-ÿ’'.-]+)?\s*\((?:19|20)\d{2}[a-z]?(?:,\s*p{1,2}\.\s*[\d–-]+)?\)/;
const PAGE_NR = /\b(?:(?:pp?\.|par\.)\s*[\d–-]|§\s*\d)/i;
const QUOTED = /[“"„][^“”"]{8,}[”"“]/;
const SEMI_QUOTED = /(?:^|[\s(])['‘][^'’]{10,}['’]/;
const BARE_URL = /\bhttps?:\/\/\S+/i;
/** Een punt of vraagteken vóór de haakjes: “… voor. (Jansen, 2021)”. */
const PERIOD_BEFORE_CITATION = /[.!?]\s+\([^()]*(?:19|20)\d{2}[a-z]?[^()]*\)/;
/** “Jansen & De Vries” buiten haakjes. */
const AMPERSAND_NAME =
  /\p{Lu}[\p{L}’'.-]*(?:\s+et\s+al\.?)?\s*&\s*\p{Lu}[\p{L}’'.-]*/u;
/** “(Jansen en De Vries, 2021)”: binnen haakjes hoort een &. */
const EN_INSIDE =
  /\([^()]*\p{Lu}[\p{L}’'.-]*\s+en\s+\p{Lu}[\p{L}’'.-]*[^()]*(?:19|20)\d{2}[a-z]?[^()]*\)/u;
/** Organisaties noemen we geen persoon met een voornaam. */
const ORG_WORD =
  /(?:bureau|ministerie|instituut|raad|stichting|vereniging|universiteit|hogeschool|centrum|dienst|commissie|organisatie|planbureau|autoriteit|academie|school|gemeente|provincie|overheid)/i;
const NAME_PARTICLES = new Set([
  'van',
  'der',
  'den',
  'de',
  'von',
  'la',
  'le',
  'du',
  'di',
  'da',
  'ter',
  'ten',
]);

const CLAIM_SIGNALS =
  /\b(?:onderzoek|onderzoekers|rapport|cijfers| statistiek|blijkt|concludeert|concluderen|aantoont|aangetoond|toont aan|gemiddeld|procent|per jaar|per maand|in \d{4}|sinds \d{4})\b/i;
const PARAPHRASE_SIGNALS =
  /\b(?:de meeste|steeds meer|steeds vaker|vaak|meestal|het is bekend|algemeen bekend|deskundigen|experts|men zegt|volgens velen|er wordt gezegd|kennelijk)\b/i;

function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
}

/** Het aantal woorden in het langste citaat tussen dubbele aanhalingstekens. */
function quotedWordCount(sentence: string): number {
  let longest = 0;
  for (const match of sentence.matchAll(/[“"„]([^“”"]{8,})[”"”]/g)) {
    longest = Math.max(longest, countWords(match[1]));
  }
  return longest;
}

/** Tekst zonder de stukken tussen haakjes. */
function outsideParentheses(sentence: string): string {
  return sentence.replace(/\([^()]*\)/g, ' ');
}

/** Lijkt dit deel van een verwijzing op een volledige persoonsnaam? */
function looksLikeFullName(value: string): boolean {
  const clean = value.replace(/[\s,;]+$/g, '').trim();
  if (!clean || ORG_WORD.test(clean)) return false;
  const words = clean.split(/\s+/).filter(Boolean);
  const capitals = words.filter((word) => /^\p{Lu}/u.test(word)).length;
  // “Jan Pieter van Oudenhoven” heeft drie hoofdletters.
  if (capitals >= 3) return true;
  // “Karen van der Zee”: een tussenvoegsel met een hoofdletter ervoor en erna.
  return words.some(
    (word, index) =>
      index > 0 &&
      index < words.length - 1 &&
      NAME_PARTICLES.has(word.toLowerCase()) &&
      /^\p{Lu}/u.test(words[index + 1]) &&
      // “Van der Zee” is een achternaam. “Karen van der Zee” heeft een voornaam.
      words
        .slice(0, index)
        .some(
          (before) =>
            /^\p{Lu}/u.test(before) && !NAME_PARTICLES.has(before.toLowerCase()),
        ),
  );
}

/** Woorden die op een naam lijken, maar het niet zijn. */
const NOT_A_NAME =
  /^(?:zie|vgl|vergelijk|bijvoorbeeld|dus|kortom|hierboven|tabel|figuur|bijlage|hoofdstuk|paragraaf|pagina|stap|deel|dit|dat|deze|die|het|de|een)$/i;

/** Afkortingen als EHV, AI en CBS zijn vaak geen bron met een jaar. */
const ABBREVIATION = /^[^a-z]+$/;

/** Lijkt de inhoud van het haakje op één auteursnaam, zoals (Jansen) of (Van der Zee)? */
function looksLikeSingleAuthor(inner: string): boolean {
  const clean = inner.replace(/[.,;]+$/g, '').trim();
  if (clean.length < 3 || NOT_A_NAME.test(clean) || ABBREVIATION.test(clean)) return false;
  const words = clean.split(/\s+/);
  if (words.length === 1) {
    // Eén woord met een hoofdletter en kleine letters, zoals Jansen.
    return /^\p{Lu}[\p{L}’'.-]*\p{Ll}[\p{L}’'.-]*$/u.test(clean);
  }
  if (words.length > 4) return false;
  const isParticle = (word: string) => NAME_PARTICLES.has(word.toLowerCase());
  // “Van der Zee” en “De Vries” hebben een tussenvoegsel. “Hoge Raad” niet.
  if (!words.some(isParticle)) return false;
  return words.every(
    (word, index) => /^\p{Lu}[\p{Ll}’'.-]+$/u.test(word) || (index > 0 && isParticle(word)),
  );
}

/** Staat er een verwijzing tussen haakjes zonder jaar, zoals (Jansen) of (Van Oudenhoven & Van der Zee)? */
function hasCitationWithoutYear(sentence: string): boolean {
  for (const match of sentence.matchAll(/\(([^()]{3,160})\)/g)) {
    const inner = match[1].trim();
    if (!inner) continue;
    // Een jaartal of z.d. maakt de verwijzing compleet genoeg voor deze controle.
    if (/(?:19|20)\d{2}|\bz\.d\.|\bs\.d\./i.test(inner)) continue;
    if (!/^\p{Lu}/u.test(inner)) continue;
    if (/\bet al\.?/iu.test(inner)) return true;
    // Twee auteurs met & of en, zonder jaar.
    if (
      /\p{Lu}[\p{L}’'.-]*(?:\s+(?:van|der|den|de|von|la|le|du|di|da|ter|ten)\b[\p{L}’'.-]*)*\s*(?:&|\ben\b)\s*\p{Lu}/u.test(
        inner,
      )
    ) {
      return true;
    }
    // Eén auteur zonder jaar, zoals (Jansen).
    if (looksLikeSingleAuthor(inner)) return true;
  }
  return false;
}

/** Staan er voornamen in een verwijzing tussen haakjes? */
function hasFirstNames(sentence: string): boolean {
  for (const match of sentence.matchAll(/\(([^()]*(?:19|20)\d{2}[a-z]?[^()]*)\)/g)) {
    const beforeYear = match[1].slice(0, match[1].search(/(?:19|20)\d{2}/));
    const names = beforeYear.replace(/[\s,]+$/g, '').trim();
    if (!names) continue;
    const parts = names.split(/;|\ben\b|&/);
    if (parts.some((part) => looksLikeFullName(part))) return true;
  }
  return false;
}

export function splitSentences(paragraph: string): string[] {
  // Splits na een eindteken (met eventueel sluitend aanhalingsteken) en een hoofdletter.
  // Cijfers tellen niet als begin: anders knipt "p. 12" een verwijzing doormidden.
  const prepared = paragraph
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([.!?…][”"’']?)\s+(?=["“„'‘]?[A-ZÀ-Ý])/gu, '$1\u0001');
  return prepared
    .split('\u0001')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function analyse(text: string): Analysis {
  const source = text.replace(/\r\n?/g, '\n').trim();
  const empty: Analysis = {
    paragraphs: [],
    advices: [],
    stats: { words: 0, sentences: 0, flagged: 0, ok: 0 },
    truncated: 0,
  };
  if (!source) return empty;

  const rawParagraphs = source.split(/\n{2,}/);
  const paragraphs: Paragraph[] = [];
  const advices: Advice[] = [];
  let sentenceId = 0;
  let flagged = 0;
  let ok = 0;

  for (const rawParagraph of rawParagraphs) {
    const lines = rawParagraph
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const sentences: Sentence[] = [];
    for (const line of lines) {
      // Koppen en losse labels slaan we over.
      const isHeading = line.length < 60 && !/[.!?]$/.test(line) && !/\d/.test(line);
      for (const sentenceText of splitSentences(line)) {
        sentenceId += 1;
        const sentence: Sentence = {
          id: sentenceId,
          text: sentenceText,
          kind: 'plain',
          flagged: false,
        };

        if (!isHeading && sentenceText.length >= 25) {
          const verdict = judge(sentenceText);
          if (verdict) {
            sentence.kind = verdict.kind;
            sentence.flagged = true;
            flagged += 1;
            advices.push({
              id: `advies-${sentenceId}`,
              sentenceId,
              kind: verdict.kind,
              group: verdict.group,
              badge: verdict.badge,
              reason: verdict.reason,
              hint: verdict.hint,
              severity: verdict.severity,
              hasCitation: verdict.hasCitation,
              blockQuote: verdict.blockQuote,
              periodBeforeCitation: verdict.periodBeforeCitation,
              ampersand: verdict.ampersand,
              enInside: verdict.enInside,
              firstNames: verdict.firstNames,
            });
          } else if (CITATION_PAREN.test(sentenceText) || CITATION_NARR.test(sentenceText)) {
            sentence.kind = 'ok';
            sentence.flagged = true;
            ok += 1;
          }
        }

        sentences.push(sentence);
      }
    }
    if (sentences.length > 0) paragraphs.push({ sentences });
  }

  advices.sort((a, b) => b.severity - a.severity || a.sentenceId - b.sentenceId);
  const shown = advices.slice(0, 14);
  const truncated = advices.length - shown.length;

  return {
    paragraphs,
    advices: shown,
    stats: {
      words: countWords(source),
      sentences: sentenceId,
      flagged,
      ok,
    },
    truncated,
  };
}

type Verdict = {
  kind: Exclude<SentenceKind, 'plain' | 'ok'>;
  group: Exclude<KindGroup, 'complete'>;
  badge: string;
  reason: string;
  hint: string;
  severity: number;
  hasCitation: boolean;
  blockQuote?: boolean;
  periodBeforeCitation?: boolean;
  ampersand?: boolean;
  enInside?: boolean;
  firstNames?: boolean;
};

function judge(sentence: string): Verdict | null {
  const hasParenCitation = CITATION_PAREN.test(sentence);
  const hasNarrativeCitation = CITATION_NARR.test(sentence);
  const hasCitation = hasParenCitation || hasNarrativeCitation;
  const hasPage = PAGE_NR.test(sentence);
  const isQuote = QUOTED.test(sentence) || SEMI_QUOTED.test(sentence);
  const blockQuote = isQuote && quotedWordCount(sentence) >= 40;
  const periodBeforeCitation = hasCitation && PERIOD_BEFORE_CITATION.test(sentence);
  const ampersand = AMPERSAND_NAME.test(outsideParentheses(sentence));
  const enInside = EN_INSIDE.test(sentence);
  const firstNames = hasFirstNames(sentence);
  const missingYear = !hasCitation && hasCitationWithoutYear(sentence);

  if (isQuote && !hasCitation) {
    return {
      kind: 'quote',
      group: 'action',
      badge: 'Letterlijk overnemen (citaat)',
      reason:
        'Goed dat je iemands woorden letterlijk gebruikt! Zet die woorden tussen aanhalingstekens en noem de auteur, het jaar en de pagina. Bij audio of video noem je een tijdstempel.',
      hint: 'Citaat: aanhalingstekens + auteur + jaar + pagina. In eigen woorden? Dan geen aanhalingstekens, maar wel auteur + jaar.',
      severity: 100,
      hasCitation: false,
      blockQuote,
      periodBeforeCitation,
      ampersand,
      enInside,
      firstNames,
    };
  }

  if (!hasCitation && BARE_URL.test(sentence)) {
    return {
      kind: 'url',
      group: 'action',
      badge: 'Losse URL',
      reason:
        'Een link is een goede start, maar de lezer ziet nu niet welke bron het is. Noem in de tekst de auteur en het jaar. De volledige link hoort in je literatuurlijst.',
      hint: 'In de tekst: (Auteur, jaar). In je literatuurlijst: de volledige URL.',
      severity: 95,
      hasCitation: false,
    };
  }

  if (isQuote && hasCitation && !hasPage) {
    return {
      kind: 'incomplete',
      group: 'action',
      badge: 'Verwijzing nog niet af',
      reason:
        'Goed bezig, je hebt de bron al genoemd! Voeg alleen nog het paginanummer toe. Bij audio of video gebruik je een tijdstempel.',
      hint: 'Bijna klaar: (De Vries, 2024, p. 18).',
      severity: 90,
      hasCitation: true,
      blockQuote,
      periodBeforeCitation,
      ampersand,
      enInside,
      firstNames,
    };
  }

  if (enInside) {
    return {
      kind: 'enInside',
      group: 'action',
      badge: '‘en’ tussen haakjes',
      reason:
        'In een verwijzing tussen haakjes schrijf je “&” tussen twee auteurs, niet “en”. In de lopende tekst is het juist andersom.',
      hint: 'Goed: (Jansen & De Vries, 2021). In de lopende tekst: Jansen en De Vries (2021).',
      severity: 91,
      hasCitation: true,
      blockQuote,
      periodBeforeCitation,
      ampersand,
      enInside: true,
      firstNames,
    };
  }

  if (firstNames) {
    return {
      kind: 'firstnames',
      group: 'action',
      badge: 'Voornamen in de verwijzing',
      reason:
        'In de tekst noem je alleen de achternaam van de auteur. Voornamen horen niet in de verwijzing.',
      hint: 'Goed: (Van Oudenhoven, 2019). Niet: (Jan Pieter van Oudenhoven, 2019).',
      severity: 87,
      hasCitation: true,
      blockQuote,
      periodBeforeCitation,
      ampersand,
      enInside: false,
      firstNames: true,
    };
  }

  if (periodBeforeCitation) {
    return {
      kind: 'period',
      group: 'action',
      badge: 'Punt vóór de bron',
      reason:
        'De punt staat vóór de bronvermelding. Daardoor lijkt de verwijzing los te staan van de zin. Zet de punt na de haakjes.',
      hint: 'Goed: … verantwoordelijk voor (Jansen, 2021). Fout: … verantwoordelijk voor. (Jansen, 2021)',
      severity: 93,
      hasCitation: true,
      blockQuote,
      periodBeforeCitation: true,
      ampersand,
      enInside,
      firstNames,
    };
  }

  if (ampersand) {
    return {
      kind: 'ampersand',
      group: 'action',
      badge: '& in de lopende tekst',
      reason:
        'Je gebruikt “&” buiten haakjes. In de lopende tekst schrijf je “en”. Gebruik “&” alleen tussen haakjes bij de bronvermelding.',
      hint: 'Goed: Jansen en De Vries (2021). Ook goed: (Jansen & De Vries, 2021).',
      severity: 88,
      hasCitation,
      blockQuote,
      periodBeforeCitation: false,
      ampersand: true,
      enInside,
      firstNames,
    };
  }

  if (missingYear) {
    return {
      kind: 'year',
      group: 'action',
      badge: 'Jaartal ontbreekt',
      reason:
        'Je noemt een auteur, maar niet het jaar. Zonder jaar kan de lezer de bron niet vinden.',
      hint: 'Zet het jaar erbij: (Jansen, 2019) of (Jansen & De Vries, 2019). Weet je het jaar niet? Gebruik dan z.d.: (Jansen, z.d.).',
      severity: 89,
      hasCitation: false,
    };
  }

  if (
    !hasCitation &&
    /\b\d+\s?(?:%|procent)|\b\d+(?:[,.]\d+)?\s?(?:miljoen|miljard)\b/.test(sentence)
  ) {
    return {
      kind: 'claim',
      group: 'recommend',
      badge: 'Feit of cijfer',
      reason:
        'Je noemt een cijfer. Mooi, want zo wordt je tekst concreet. Zet er de bron bij, dan kan de lezer controleren waar het cijfer vandaan komt.',
      hint: 'Komt het cijfer niet uit je eigen onderzoek? Noem dan de bron in de tekst.',
      severity: 85,
      hasCitation: false,
    };
  }

  const yearOnly = /\b(?:19|20)\d{2}\b/.test(sentence);
  if (!hasCitation && (CLAIM_SIGNALS.test(sentence) || yearOnly) && sentence.length >= 35) {
    return {
      kind: 'claim',
      group: 'recommend',
      badge: 'Feit of cijfer',
      reason:
        'Deze zin noemt een feit of verwijst naar onderzoek. Voeg de bron toe, dan kan de lezer verder lezen en zelf controleren.',
      hint: 'Ook een samenvatting van een onderzoek krijgt een bron in de tekst.',
      severity: 80,
      hasCitation: false,
    };
  }

  if (!hasCitation && !isQuote && PARAPHRASE_SIGNALS.test(sentence)) {
    return {
      kind: 'paraphrase',
      group: 'recommend',
      badge: 'In eigen woorden (parafrase)',
      reason:
        'Deze zin klinkt als een samenvatting in je eigen woorden. Zet er de auteur en het jaar bij. Aanhalingstekens zijn hier niet nodig.',
      hint: 'In eigen woorden: geen aanhalingstekens, wel (Auteur, jaar).',
      severity: 70,
      hasCitation: false,
    };
  }

  if (!hasCitation && /\(\s*(?:19|20)\d{2}\s*\)/.test(sentence)) {
    return {
      kind: 'incomplete',
      group: 'action',
      badge: 'Verwijzing nog niet af',
      reason:
        'Je hebt al een jaartal staan. Voeg ook de achternaam van de auteur toe, dan kan de lezer de bron vinden.',
      hint: 'Maak de verwijzing af: (De Vries, 2024).',
      severity: 75,
      hasCitation: false,
    };
  }

  // Alleen een lange, onpersoonlijke zin. Een eigen ervaring ("ik", "wij") heeft
  // geen bron nodig en gaf te veel ruis.
  const personal = /\b(?:ik|mij|mijn|wij|ons|onze|we)\b/i.test(sentence);
  if (!hasCitation && !isQuote && !personal && sentence.length >= 150) {
    return {
      kind: 'paraphrase',
      group: 'recommend',
      badge: 'Controleer de bron',
      reason:
        'Deze lange zin kan informatie uit een bron bevatten. Controleer of de inhoud echt van jou is. Zo niet, noem dan de bron.',
      hint: 'Bij twijfel: schrijf het in je eigen woorden én noem de bron.',
      severity: 25,
      hasCitation: false,
    };
  }

  return null;
}

export const PRACTICE_TEXT = `De studenten van de opleiding Pedagogiek werken vaak in projectgroepen. De docenten zien dat sommige groepen pas laat beginnen met plannen. Studenten geven aan dat zij de opdracht soms onduidelijk vinden. In de lessen wordt besproken hoe een groep tot een goede taakverdeling komt. (Van Oudenhoven & Van der Zee, 2019)

Volgens de website van de opleiding is een diverse groep sterker in het bedenken van oplossingen. (Werken aan diversiteit, 2019)

In het boek staat: "Samenwerken vraagt om duidelijke afspraken en een vaste contactpersoon" (Van Oudenhoven & Van der Zee, 2019).

Uit eerder onderzoek blijkt dat studenten meer leren van elkaar (Van Oudenhoven & Van der Zee).

Volgens de theorie over diversiteit (Jan Pieter van Oudenhoven en Karen van der Zee, 2019) begrijpen studenten elkaar beter.

Literatuurlijst

Jansen, J. (2024). Samenwerken aan beleid Boom. Opgehaald van de website van de uitgever.`;

export const SAMPLE_TEXT = `Steeds meer hbo-studenten hebben last van stress tijdens hun stage. Uit een enquête onder 1200 studenten blijkt dat 62% zich weleens overweldigd voelt door school en stage tegelijk. "Studenten hebben meer begeleiding nodig bij de start van hun stage" (Bakker, 2023). Volgens Jansen en De Vries (2022) helpt een vaste contactpersoon op de stageplek het meest. Ook blijkt dat studenten met een eigen leerdoel zich sneller thuis voelen op de werkplek. De studentenraad schrijft dat de begeleiding per opleiding erg verschilt. De resultaten van de enquête worden besproken in de lessen. Het aantal studenten met een burn-outklacht is gestegen naar 28%. Meer informatie staat op https://www.studentenwelzijn.nl.`;
