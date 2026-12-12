export type SentenceKind =
  | 'plain'
  | 'quote'
  | 'claim'
  | 'paraphrase'
  | 'incomplete'
  | 'url'
  | 'ok';

/** Drie kleurgroepen: actie nodig, bron aanbevolen, compleet. */
export type KindGroup = 'action' | 'recommend' | 'complete';

export function groupOf(kind: SentenceKind): KindGroup | null {
  switch (kind) {
    case 'quote':
    case 'incomplete':
    case 'url':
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
const PAGE_NR = /\bp{1,2}\.\s*[\d–-]/;
const QUOTED = /[“"„][^“”"]{8,}[”"“]/;
const SEMI_QUOTED = /(?:^|[\s(])['‘][^'’]{10,}['’]/;
const BARE_URL = /\bhttps?:\/\/\S+/i;

const CLAIM_SIGNALS =
  /\b(?:onderzoek|onderzoekers|rapport|cijfers| statistiek|blijkt|concludeert|concluderen|aantoont|aangetoond|toont aan|gemiddeld|procent|per jaar|per maand|in \d{4}|sinds \d{4})\b/i;
const PARAPHRASE_SIGNALS =
  /\b(?:de meeste|steeds meer|steeds vaker|vaak|meestal|het is bekend|algemeen bekend|deskundigen|experts|men zegt|volgens velen|er wordt gezegd|kennelijk)\b/i;

function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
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
};

function judge(sentence: string): Verdict | null {
  const hasParenCitation = CITATION_PAREN.test(sentence);
  const hasNarrativeCitation = CITATION_NARR.test(sentence);
  const hasCitation = hasParenCitation || hasNarrativeCitation;
  const hasPage = PAGE_NR.test(sentence);
  const isQuote = QUOTED.test(sentence) || SEMI_QUOTED.test(sentence);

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

export const SAMPLE_TEXT = `Steeds meer hbo-studenten hebben last van stress tijdens hun stage. Uit een enquête onder 1200 studenten blijkt dat 62% zich weleens overweldigd voelt door school en stage tegelijk. "Studenten hebben meer begeleiding nodig bij de start van hun stage" (Bakker, 2023). Volgens Jansen en De Vries (2022) helpt een vaste contactpersoon op de stageplek het meest. Ook blijkt dat studenten met een eigen leerdoel zich sneller thuis voelen op de werkplek. De studentenraad schrijft dat de begeleiding per opleiding erg verschilt. De resultaten van de enquête worden besproken in de lessen. Het aantal studenten met een burn-outklacht is gestegen naar 28%. Meer informatie staat op https://www.studentenwelzijn.nl.`;
