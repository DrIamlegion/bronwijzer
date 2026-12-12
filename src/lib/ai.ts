import type { Analysis } from './analyze';

/* --------------------------- Slimme analyse ---------------------------- */

export type Insight = {
  title: string;
  body: string;
  items?: string[];
  example?: string;
};

export type Starter = { label: string; text: string };

function wordCount(value: string): number {
  return (value.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
}

/**
 * Twee invulbare zinsstarters waarmee een student een zin in eigen woorden
 * kan navertellen. De placeholders vul je zelf in.
 */
export function paraphraseStarters(): Starter[] {
  return [
    { label: 'Begin met de auteur', text: 'Volgens [Auteur] ([Jaar]) blijkt dat …' },
    {
      label: 'Vertel het in je eigen woorden',
      text: 'In de praktijk komt dit erop neer dat … ([Auteur], [Jaar]).',
    },
  ];
}

/** Kant-en-klare prompt voor de AI-chat die de student zelf al gebruikt. */
export function paraphrasePrompt(sentence: string): string {
  return `Je bent een schrijfcoach voor een eerstejaars hbo-student. Help mij deze zin in mijn eigen woorden te zeggen, met een APA 7-verwijzing.

Zin uit mijn verslag:
"${sentence.trim()}"

Geef kort:
1. een parafrase in één of twee zinnen, in eenvoudig Nederlands;
2. de verwijzing voor in de tekst, met [Auteur] en [Jaar] als placeholders;
3. één tip om plagiaat te voorkomen.

Verzin geen bronnen, auteurs of jaartallen. Verander mijn zin niet, geef alleen een voorstel.`;
}

/** Signaalwoorden en cijfers die bijna altijd een bron nodig hebben. */
const SOURCE_SIGNAL =
  /\b(?:onderzoek|onderzoekers|studie|rapport|cijfers|blijkt|blijken|volgens|concludeert|concludeerden|toont aan|aantoont|wijst uit|wees uit|percentage|procent)\b|\b(?:19|20)\d{2}\b|\d+\s?(?:%|procent)/i;

/** Formele woorden die vaak uit een brontekst komen. */
const FORMAL =
  /\b(?:derhalve|tevens|alsmede|teneinde|dient|dienen|met betrekking tot|in het kader van|ten behoeve van|wordt geacht|zulks|hierbij|als volgt)\b/i;

/** Heeft deze zin een signaal dat er een bron bij hoort? */
export function hasSourceSignal(text: string): boolean {
  return SOURCE_SIGNAL.test(text);
}

/** Klinkt deze zin formeel, zoals een stuk uit een brontekst? */
export function hasFormalTone(text: string): boolean {
  return FORMAL.test(text);
}

/** Woorden die na “worden” een bijvoeglijk naamwoord zijn, geen deelwoord. */
const NOT_PARTICIPLE = /^(?:bekend|beroemd|gezond|geliefd|gewoon|verkeerd|verlegen)$/i;

/** Voltooid deelwoord: met ge-, be-, ver-, ont-, her- of er-, en op t, d of n. */
const PARTICIPLE = /^(?:(?:ge|be|ver|ont|her|er)\w{2,}|\w*ge\w{2,})[tdn]$/i;

/** Vormen van “worden” die op een voltooid deelwoord kunnen wijzen. */
const AUXILIARY = /^(?:wordt|worden|werd|werden)$/i;

/** Hoeveel woorden na “worden” we bekijken. */
const LOOK_AHEAD = 5;

/**
 * Staat de zin in de lijdende vorm: wordt/werden + voltooid deelwoord?
 * We kijken tot vijf woorden verder, zodat “In de lessen worden de resultaten
 * besproken” ook telt. “Wordt dokter” of “wordt het” telt niet mee, want daar
 * staat geen deelwoord.
 */
export function hasPassiveVoice(text: string): boolean {
  const words = text.split(/[^\p{L}]+/u).filter(Boolean);
  for (let index = 0; index < words.length; index += 1) {
    if (!AUXILIARY.test(words[index])) continue;
    const end = Math.min(words.length, index + 1 + LOOK_AHEAD);
    for (let next = index + 1; next < end; next += 1) {
      const word = words[next];
      if (PARTICIPLE.test(word) && !NOT_PARTICIPLE.test(word)) return true;
    }
  }
  return false;
}

/** Gebruikt de zin een vaag woord zoals “iets”, “dingen” of “eigenlijk”? */
export function hasVagueWord(text: string): boolean {
  return /\b(dingen|iets|eigenlijk|best wel|nogal|een hoop|wat betreft|op het gebied van)\b/i.test(
    text,
  );
}

/** Analyse en schrijftips die altijd werken, zonder sleutel en zonder internet. */
export function localInsights(analysis: Analysis, text: string): Insight[] {
  if (!text.trim()) return [];

  const sentences = analysis.paragraphs.flatMap((paragraph) => paragraph.sentences);
  const total = analysis.stats.sentences;
  const complete = analysis.stats.ok;
  const missing = analysis.stats.flagged;
  const action = analysis.advices.filter((advice) => advice.group === 'action').length;
  const recommend = analysis.advices.length - action;
  const quoteProblems = analysis.advices.filter((advice) => advice.kind === 'quote').length;

  const insights: Insight[] = [
    {
      title: 'Wat de analyse ziet',
      body: `${total} zinnen, ${missing} zonder volledige bron en ${complete} met een complete verwijzing.`,
      items: [
        `${action} punten waar je iets moet doen, zoals een ontbrekende pagina of een losse URL.`,
        `${recommend} zinnen die waarschijnlijk een bron nodig hebben.`,
        quoteProblems > 0
          ? `${quoteProblems} letterlijke citaten missen nog een bron of paginanummer.`
          : 'Geen losse citaten gevonden zonder bron.',
      ],
    },
  ];

  // Signaalwoorden: zinnen die bijna altijd uit een bron komen.
  const signals = sentences.filter((sentence) => hasSourceSignal(sentence.text));
  if (signals.length > 0) {
    insights.push({
      title: 'Zinnen met een bron-signaal',
      body: `${signals.length} ${
        signals.length === 1 ? 'zin noemt' : 'zinnen noemen'
      } een onderzoek, een cijfer, een jaartal of een signaalwoord als ‘volgens’ of ‘blijkt uit’. Daar hoort bijna altijd een verwijzing bij.`,
      items: signals
        .slice(0, 3)
        .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
    });
  }

  // Formele of gekopieerde zinnen zonder aanhalingstekens.
  const copied = sentences.filter(
    (sentence) =>
      !/[“”"]/.test(sentence.text) &&
      (hasFormalTone(sentence.text) || wordCount(sentence.text) >= 26),
  );
  insights.push({
    title: 'Klinkt deze zin als de bron?',
    body:
      copied.length === 0
        ? 'Geen zinnen die verdacht veel op een brontekst lijken. Je schrijft duidelijk in je eigen woorden.'
        : `Lijkt ${
            copied.length === 1 ? 'deze zin' : `een van deze ${copied.length} zinnen`
          } erg op de brontekst? Zet hem tussen aanhalingstekens of herschrijf hem in eigen woorden.`,
    items: copied
      .slice(0, 2)
      .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
  });

  // Twee kant-en-klare zinsstarters.
  insights.push({
    title: 'Begin je zin zo',
    body: 'Twee invulbare startzinnen. Vul [Auteur] en [Jaar] in met de bron die je gebruikt.',
    items: paraphraseStarters().map((starter) => `${starter.text}`),
  });

  const lengths = sentences.map((sentence) => wordCount(sentence.text));
  const average = Math.round(lengths.reduce((sum, value) => sum + value, 0) / (lengths.length || 1));
  const longest = lengths.length > 0 ? Math.max(...lengths) : 0;
  const longSentences = sentences.filter((sentence) => wordCount(sentence.text) >= 28);

  insights.push({
    title: 'Zinslengte',
    body: `Gemiddeld ${average} woorden per zin. De langste zin heeft ${longest} woorden. ${
      longSentences.length > 0
        ? `${longSentences.length} ${
            longSentences.length === 1 ? 'zin is' : 'zinnen zijn'
          } langer dan 28 woorden. Knip die in tweeën.`
        : 'Geen zin is langer dan 28 woorden. Dat leest prettig.'
    }`,
    items: longSentences
      .slice(0, 2)
      .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
  });

  const passive = sentences.filter((sentence) => hasPassiveVoice(sentence.text));
  insights.push({
    title: 'Actief of passief',
    body:
      passive.length === 0
        ? 'Geen zinnen met “wordt/werden + voltooid deelwoord” gevonden. Je schrijft vooral actief.'
        : `${passive.length} ${
            passive.length === 1 ? 'zin staat' : 'zinnen staan'
          } in de lijdende vorm. Actief schrijven maakt de zin korter en duidelijker.`,
    items: passive
      .slice(0, 2)
      .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
  });

  const vague = sentences.filter((sentence) => hasVagueWord(sentence.text));
  if (vague.length > 0) {
    insights.push({
      title: 'Vage woorden',
      body: `${vague.length} ${
        vague.length === 1 ? 'zin gebruikt' : 'zinnen gebruiken'
      } een vaag woord. Noem het concrete voorbeeld in plaats van “iets” of “dingen”.`,
      items: vague
        .slice(0, 2)
        .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
    });
  }

  const starts = new Map<string, number>();
  for (const sentence of sentences) {
    const key = sentence.text
      .toLowerCase()
      .split(/\s+/)
      .slice(0, 2)
      .join(' ')
      .replace(/[^\p{L}\s]/gu, '');
    if (key.trim().length === 0) continue;
    starts.set(key, (starts.get(key) ?? 0) + 1);
  }
  const repeated = [...starts.entries()].filter(([, count]) => count >= 3);
  if (repeated.length > 0) {
    insights.push({
      title: 'Herhaalde zinsstart',
      body: 'Deze zinnen beginnen steeds met dezelfde woorden. Varieer de start, of voeg een verbindend woord toe.',
      items: repeated.slice(0, 3).map(([start, count]) => `“${start}…” komt ${count} keer voor.`),
    });
  }

  const example =
    [...analysis.advices]
      .map((advice) => sentences.find((sentence) => sentence.id === advice.sentenceId)?.text ?? '')
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)[0] ?? sentences[0]?.text ?? '';

  insights.push({
    title: 'In eigen woorden schrijven in vier stappen',
    body: 'Zo maak je van andermans tekst je eigen zin, met de bron erbij.',
    items: [
      'Lees de bron, leg de tekst weg en schrijf de kern in je eigen woorden op.',
      'Noem de auteur in de lopende zin: "Volgens [auteur] ([jaar]) …".',
      'Geen aanhalingstekens als je het in eigen woorden zegt. Gebruik ze alleen bij een letterlijk citaat.',
      'Controleer of de betekenis klopt en of de lezer de bron kan terugvinden.',
    ],
    example: example
      ? `“${example.slice(0, 110)}${example.length > 110 ? '…' : ''}” → “Volgens [auteur] ([jaar]) …”`
      : undefined,
  });

  insights.push({
    title: 'Letterlijk overnemen of in eigen woorden?',
    body: 'Een citaat neemt de woorden letterlijk over. In eigen woorden zeg je de inhoud opnieuw.',
    items: [
      'Letterlijk overnemen (citaat): aanhalingstekens, auteur, jaar en paginanummer (of tijdstempel).',
      'In eigen woorden (parafrase): geen aanhalingstekens, wel auteur en jaar.',
      'Twijfel je? Schrijf het in je eigen woorden en noem de bron. Dat is bijna altijd goed.',
    ],
  });

  return insights;
}
