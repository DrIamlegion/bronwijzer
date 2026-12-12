/**
 * Controle van de lokale schrijfregels: bron-signalen, formele zinnen,
 * de zinsstarters en de prompt voor de AI-chat.
 *
 *   npm run check:writing
 *
 * De hulp werkt zonder sleutel en zonder internet. Deze controle merkt het
 * meteen als een latere wijziging een regel stil breekt.
 */
import {
  hasFormalTone,
  hasPassiveVoice,
  hasSourceSignal,
  hasVagueWord,
  localInsights,
  paraphrasePrompt,
  paraphraseStarters,
} from '../src/lib/ai';
import type { Insight } from '../src/lib/ai';
import type { Analysis, Sentence } from '../src/lib/analyze';

type Case = {
  text: string;
  /** Verwacht een bron-signaal. */
  signal: boolean;
  /** Verwacht een formele toon. */
  formal: boolean;
  note?: string;
};

const CASES: Case[] = [
  {
    text: 'Uit onderzoek blijkt dat studenten meer stress hebben.',
    signal: true,
    formal: false,
  },
  {
    text: 'Volgens het CBS koopt 78% van de volwassenen online.',
    signal: true,
    formal: false,
  },
  {
    text: 'In 2024 steeg het aantal aanmeldingen bij de opleiding.',
    signal: true,
    formal: false,
  },
  {
    text: 'De onderzoekers concludeerden dat het middel werkt.',
    signal: true,
    formal: false,
  },
  {
    text: 'Het percentage deelnemers blijft gelijk.',
    signal: true,
    formal: false,
  },
  {
    text: 'Volgens de auteur is dit een groot probleem.',
    signal: true,
    formal: false,
  },
  {
    text: 'Derhalve dient de school dit beleid aan te passen.',
    signal: false,
    formal: true,
  },
  {
    text: 'Derhalve is dit niet nodig.',
    signal: false,
    formal: true,
    note: 'Eén formeel woord is genoeg.',
  },
  {
    text: 'Tevens wordt hierbij vermeld dat de bijlage als volgt werkt.',
    signal: false,
    formal: true,
    note: 'Drie formele woorden in één zin.',
  },
  {
    text: 'Met betrekking tot de stage geldt een nieuwe regel.',
    signal: false,
    formal: true,
  },
  {
    text: 'Ik loop naar de winkel om brood te kopen.',
    signal: false,
    formal: false,
  },
  {
    text: 'Wij werken vandaag samen aan de opdracht.',
    signal: false,
    formal: false,
    note: '“werk” lijkt niet op “wordt”, dus geen signaal.',
  },
  {
    text: 'De docent legt de opdracht uit aan de klas.',
    signal: false,
    formal: false,
  },
  {
    text: 'Mijn stage duurt twintig weken.',
    signal: false,
    formal: false,
    note: 'Een getal is nog geen taalgebruik dat om een bron vraagt.',
  },
];

/** Zinnen met en zonder lijdende vorm. */
const PASSIVE_CASES: { text: string; passive: boolean; note?: string }[] = [
  { text: 'Het rapport wordt gemaakt door twee studenten.', passive: true },
  { text: 'De cijfers werden bepaald door het CBS.', passive: true },
  { text: 'De opdracht werd gemaakt in de les.', passive: true },
  { text: 'De regels worden bepaald door de school.', passive: true },
  {
    text: 'De resultaten worden besproken.',
    passive: true,
    note: '“besproken” eindigt op -en, niet op t of d.',
  },
  {
    text: 'De afspraak wordt afgemaakt door de docent.',
    passive: true,
    note: '“ge” staat midden in het woord.',
  },
  {
    text: 'Het voorstel wordt meegenomen naar de vergadering.',
    passive: true,
    note: '“ge” staat midden in het woord.',
  },
  {
    text: 'De taken worden gedaan in de les.',
    passive: true,
    note: '“gedaan” eindigt op -n.',
  },
  {
    text: 'In de lessen worden de resultaten besproken.',
    passive: true,
    note: 'Het deelwoord staat drie woorden verder.',
  },
  {
    text: 'Het rapport werd door twee studenten gemaakt.',
    passive: true,
    note: 'Het deelwoord staat vier woorden verder.',
  },
  {
    text: 'Het wordt een lange dag in de klas.',
    passive: false,
    note: 'Tot vijf woorden verder staat geen deelwoord.',
  },
  {
    text: 'De student wordt later dokter.',
    passive: false,
    note: '“dokter” is geen voltooid deelwoord.',
  },
  {
    text: 'Het wordt een lange dag.',
    passive: false,
    note: '“een” is geen voltooid deelwoord.',
  },
  {
    text: 'Wordt het morgen warm?',
    passive: false,
    note: '“het” eindigt op t, maar is geen voltooid deelwoord.',
  },
  {
    text: 'De uitslag wordt bekend.',
    passive: false,
    note: '“bekend” is een bijvoeglijk naamwoord.',
  },
  {
    text: 'Hij wordt beroemd.',
    passive: false,
    note: '“beroemd” is een bijvoeglijk naamwoord.',
  },
  {
    text: 'De resultaten worden goed.',
    passive: false,
    note: '“goed” heeft geen voorvoegsel van een deelwoord.',
  },
  { text: 'Ik maak het rapport vandaag af.', passive: false },
  { text: 'Wij bespreken de resultaten in de les.', passive: false },
  { text: 'De school bepaalt de regels.', passive: false },
];

/** Zinnen met en zonder een vaag woord. */
const VAGUE_CASES: { text: string; vague: boolean; note?: string }[] = [
  { text: 'Dit is eigenlijk best wel lastig.', vague: true },
  { text: 'Ik heb nogal wat dingen geleerd.', vague: true },
  { text: 'Er is een hoop discussie over dit onderwerp.', vague: true },
  { text: 'Dat ligt op het gebied van gezondheid.', vague: true },
  { text: 'Wat betreft de stage gaat het goed.', vague: true },
  {
    text: 'De resultaten zijn duidelijk.',
    vague: false,
    note: '“duidelijk” is geen vaag woord in deze regel.',
  },
  { text: 'De docent geeft uitleg over de opdracht.', vague: false },
  {
    text: 'Wij oefenen elke week met APA.',
    vague: false,
    note: '“elke” staat niet in de lijst met vage woorden.',
  },
];

/** Een zin van precies n woorden, om de lengteregel te testen. */
function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `woord${index + 1}`).join(' ') + '.';
}

function card(insights: Insight[], title: string): Insight | undefined {
  return insights.find((insight) => insight.title === title);
}

/** Kleine analyse voor localInsights, zonder de hele app te draaien. */
function analysisFor(paragraphs: string[][]): Analysis {
  let id = 0;
  const built = paragraphs.map((texts) => ({
    sentences: texts.map((text): Sentence => ({ id: (id += 1), text, kind: 'plain', flagged: false })),
  }));
  const total = id;
  return {
    paragraphs: built,
    advices: [],
    stats: { words: 0, sentences: total, flagged: 0, ok: total },
    truncated: 0,
  };
}

let problems = 0;

function problem(message: string) {
  problems += 1;
  console.log(`  FOUT: ${message}`);
}

console.log('Controle van de lokale schrijfregels.\n');

for (const item of CASES) {
  const signal = hasSourceSignal(item.text);
  const formal = hasFormalTone(item.text);
  const ok = signal === item.signal && formal === item.formal;
  console.log(`${ok ? 'goed' : 'FOUT'}: “${item.text}”`);
  console.log(
    `  signaal ${signal ? 'ja' : 'nee'}, formeel ${formal ? 'ja' : 'nee'} ` +
      `(verwacht ${item.signal ? 'ja' : 'nee'}, ${item.formal ? 'ja' : 'nee'})` +
      `${item.note ? ` — ${item.note}` : ''}`,
  );
  if (signal !== item.signal) problem(`bron-signaal: ${signal ? 'ja' : 'nee'}`);
  if (formal !== item.formal) problem(`formele toon: ${formal ? 'ja' : 'nee'}`);
}

// Lijdende vorm: wordt/werden + voltooid deelwoord.
for (const item of PASSIVE_CASES) {
  const passive = hasPassiveVoice(item.text);
  console.log(`${passive === item.passive ? 'goed' : 'FOUT'}: “${item.text}”`);
  console.log(
    `  passief ${passive ? 'ja' : 'nee'} (verwacht ${item.passive ? 'ja' : 'nee'})` +
      `${item.note ? ` — ${item.note}` : ''}`,
  );
  if (passive !== item.passive) problem(`passief: ${passive ? 'ja' : 'nee'}`);
}

// Vage woorden.
for (const item of VAGUE_CASES) {
  const vague = hasVagueWord(item.text);
  console.log(`${vague === item.vague ? 'goed' : 'FOUT'}: “${item.text}”`);
  console.log(
    `  vaag woord ${vague ? 'ja' : 'nee'} (verwacht ${item.vague ? 'ja' : 'nee'})` +
      `${item.note ? ` — ${item.note}` : ''}`,
  );
  if (vague !== item.vague) problem(`vaag woord: ${vague ? 'ja' : 'nee'}`);
}

// De inzichten zelf: een signaal of een formele zin moet een kaart geven.
const withSignal = localInsights(
  analysisFor([['Uit onderzoek blijkt dat studenten meer stress hebben.']]),
  'Uit onderzoek blijkt dat studenten meer stress hebben.',
);
const signalCard = withSignal.find((insight) => insight.title === 'Zinnen met een bron-signaal');
if (!signalCard) problem('kaart “Zinnen met een bron-signaal” ontbreekt bij een signaal');
else if (!signalCard.body.includes('1 zin noemt')) problem('kaart telt de zin niet');
else if (!signalCard.items?.length) problem('kaart noemt de zin niet');

const tanpaSignal = localInsights(
  analysisFor([['Ik loop naar de winkel om brood te kopen.']]),
  'Ik loop naar de winkel om brood te kopen.',
);
if (tanpaSignal.some((insight) => insight.title === 'Zinnen met een bron-signaal')) {
  problem('kaart “Zinnen met een bron-signaal” verschijnt zonder signaal');
}

const formalOnly = localInsights(
  analysisFor([['Derhalve dient de school dit beleid aan te passen.']]),
  'Derhalve dient de school dit beleid aan te passen.',
);
const copiedCard = formalOnly.find((insight) => insight.title === 'Klinkt deze zin als de bron?');
if (!copiedCard) problem('kaart “Klinkt deze zin als de bron?” ontbreekt');
else if (!copiedCard.items?.length) problem('formele zin staat niet in de kaart');

// Een letterlijk citaat tussen aanhalingstekens telt niet als kopieerzin.
const quotedAnalysis = analysisFor([['“Derhalve dient de school dit beleid aan te passen” (Jansen, 2020).']]);
const quotedInsights = localInsights(
  quotedAnalysis,
  '“Derhalve dient de school dit beleid aan te passen” (Jansen, 2020).',
);
const quotedCard = quotedInsights.find((insight) => insight.title === 'Klinkt deze zin als de bron?');
if (quotedCard?.items?.length) problem('citaat tussen aanhalingstekens staat toch in de kopieerkaart');

// Lijdende vorm: de kaart noemt de zin, of meldt dat de tekst actief is.
const passiveText = 'Het rapport wordt gemaakt door twee studenten.';
const passiveCard = card(
  localInsights(analysisFor([[passiveText]]), passiveText),
  'Actief of passief',
);
if (!passiveCard) problem('kaart “Actief of passief” ontbreekt');
else if (!passiveCard.body.includes('1 zin staat')) problem('kaart telt de passieve zin niet');
else if (!passiveCard.items?.length) problem('passieve zin staat niet in de kaart');

const activeText = 'Ik maak het rapport vandaag af.';
const activeCard = card(localInsights(analysisFor([[activeText]]), activeText), 'Actief of passief');
if (!activeCard?.body.includes('vooral actief')) problem('kaart meldt geen actieve tekst');

// Vage woorden: alleen een kaart als er echt een vaag woord staat.
const vagueText = 'Ik heb nogal wat dingen geleerd.';
const vagueCard = card(localInsights(analysisFor([[vagueText]]), vagueText), 'Vage woorden');
if (!vagueCard) problem('kaart “Vage woorden” ontbreekt bij een vaag woord');
else if (!vagueCard.body.includes('1 zin gebruikt')) problem('kaart telt de vage zin niet');
else if (!vagueCard.items?.length) problem('vage zin staat niet in de kaart');

const clearText = 'De resultaten zijn duidelijk.';
if (card(localInsights(analysisFor([[clearText]]), clearText), 'Vage woorden')) {
  problem('kaart “Vage woorden” verschijnt zonder vaag woord');
}

// Zinslengte: 28 woorden of meer geeft een tip, minder niet.
const longText = words(30);
const longCard = card(localInsights(analysisFor([[longText]]), longText), 'Zinslengte');
if (!longCard) problem('kaart “Zinslengte” ontbreekt');
else if (!longCard.body.includes('1 zin is langer dan 28 woorden')) {
  problem('kaart telt de lange zin niet');
} else if (!longCard.items?.length) problem('lange zin staat niet in de kaart');

const shortText = words(12);
const shortCard = card(localInsights(analysisFor([[shortText]]), shortText), 'Zinslengte');
if (!shortCard?.body.includes('Geen zin is langer dan 28 woorden')) {
  problem('kaart meldt geen korte zinnen');
}

// Een lange zin zonder aanhalingstekens telt als kopieerzin vanaf 26 woorden.
const copiedLong = card(
  localInsights(analysisFor([[words(26)]]), words(26)),
  'Klinkt deze zin als de bron?',
);
if (!copiedLong?.items?.length) problem('zin van 26 woorden staat niet in de kopieerkaart');

const copiedShort = card(
  localInsights(analysisFor([[words(25)]]), words(25)),
  'Klinkt deze zin als de bron?',
);
if (copiedShort?.items?.length) problem('zin van 25 woorden staat toch in de kopieerkaart');

// Dezelfde start drie keer valt op, twee keer niet.
const repeatedSentences = [
  'Studenten ervaren stress.',
  'Studenten ervaren druk.',
  'Studenten ervaren veel werk.',
];
const repeatedCard = card(
  localInsights(analysisFor([repeatedSentences]), repeatedSentences.join(' ')),
  'Herhaalde zinsstart',
);
if (!repeatedCard) problem('kaart “Herhaalde zinsstart” ontbreekt');
else if (!repeatedCard.items?.[0]?.includes('3 keer')) problem('kaart telt de herhaling niet');

const twiceSentences = ['Studenten ervaren stress.', 'Studenten ervaren druk.'];
if (
  card(
    localInsights(analysisFor([twiceSentences]), twiceSentences.join(' ')),
    'Herhaalde zinsstart',
  )
) {
  problem('kaart “Herhaalde zinsstart” verschijnt al bij twee zinnen');
}

// De vaste uitlegkaarten blijven staan.
const alwaysCard = card(withSignal, 'Wat de analyse ziet');
if (!alwaysCard?.items?.length) problem('kaart “Wat de analyse ziet” ontbreekt');

const stepsCard = card(withSignal, 'In eigen woorden schrijven in vier stappen');
if (!stepsCard) problem('kaart met de vier stappen ontbreekt');
else if ((stepsCard.items?.length ?? 0) !== 4) problem('kaart met de vier stappen heeft geen vier punten');
else if (!stepsCard.example?.includes('[auteur]')) problem('voorbeeld in de stappenkaart mist [auteur]');

const quoteCard = card(withSignal, 'Letterlijk overnemen of in eigen woorden?');
if (!quoteCard) problem('kaart over citaat en parafrase ontbreekt');
else if ((quoteCard.items?.length ?? 0) !== 3) problem('kaart over citaat en parafrase heeft geen drie punten');

// Twee startzinnen met beide placeholders.
const starters = paraphraseStarters();
if (starters.length !== 2) problem(`${starters.length} zinsstarters, verwacht 2`);
for (const starter of starters) {
  if (!starter.label.trim()) problem('zinsstarter zonder label');
  if (!starter.text.includes('[Auteur]') || !starter.text.includes('[Jaar]')) {
    problem(`zinsstarter mist [Auteur] of [Jaar]: ${starter.text}`);
  }
}
const starterCard = withSignal.find((insight) => insight.title === 'Begin je zin zo');
if (!starterCard || (starterCard.items?.length ?? 0) !== starters.length) {
  problem('kaart “Begin je zin zo” toont niet beide starters');
}

// De prompt moet de zin overnemen en om APA 7 vragen.
const prompt = paraphrasePrompt('  Studenten hebben meer stress.  ');
for (const needed of ['APA 7', 'Studenten hebben meer stress.', '[Auteur]', '[Jaar]', 'Verzin geen bronnen']) {
  if (!prompt.includes(needed)) problem(`prompt mist “${needed}”`);
}
if (prompt.includes('  Studenten')) problem('prompt neemt de spaties over');

// Lege tekst geeft geen inzichten.
if (localInsights(analysisFor([[]]), '   ').length !== 0) problem('lege tekst geeft toch inzichten');

console.log(problems === 0 ? '\nAlles goed.' : `\n${problems} probleem(en) gevonden.`);
process.exitCode = problems === 0 ? 0 : 1;
