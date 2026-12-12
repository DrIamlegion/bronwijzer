/**
 * Controle van de lijstcontrole: past de tekst bij de literatuurlijst?
 *
 *   npm run check:coverage
 *
 * Elke regel noemt de tekst, de lijst en wat de controle moet melden.
 * left = verwijzingen die niet in de lijst staan, partial = verwijzingen die
 * maar één van de twee auteurs noemen, yearless = haakjes zonder jaar,
 * issues = fouten in de lijst zelf, right = lijstregels die nergens in de
 * tekst staan. Zo blijven valse meldingen zichtbaar.
 */
import { checkCoverage } from '../src/lib/coverage';
import type { ListEntry } from '../src/lib/types';
import { THESIS_LIST, THESIS_TEXT } from './thesisSample';

function entry(plain: string): ListEntry {
  return { id: plain, runs: [{ text: plain }], plain, sortKey: '', origin: 'controle' };
}

const TWO = 'Jansen, J., & De Vries, P. (2020). Samenwerken aan beleid.';
const THREE = 'Jansen, J., De Vries, P., & Bakker, T. (2020). Samenwerken aan beleid.';
const FOUR =
  'Jansen, J., De Vries, P., Bakker, T., & Visser, K. (2020). Samenwerken aan beleid.';
const NO_DATE = 'Jansen, J. (z.d.). Samenwerken aan beleid.';
const BAKKER = 'Bakker, T. (2021). Samenwerken aan beleid.';
const YEAR_A = 'Jansen, J. (2020a). Eerste stuk over beleid.';
const YEAR_B = 'Jansen, J. (2020b). Tweede stuk over beleid.';
const DE_VRIES = 'De Vries, P. (2021). Cijfers over beleid.';

/** Twee alinea's uit echte teksten, met veel haakjes die geen bron zijn. */
const REAL_TEXT = [
  'De Europese Unie (EU) is een uit 27 Europese landen bestaand statenverband. De bijdragen van de lidstaten zijn gerelateerd aan de omvang van de nationale economie, het bruto nationaal inkomen (BNI). De BNI-afdracht van elke lidstaat is van twee factoren afhankelijk. De begroting van de EU mag geen tekort hebben (zie bijlage). Deze zogeheten brexit was de eerste keer dat een geheel land uit de EU trad (in 1985 trad Groenland uit de EG, maar Groenland geldt als een autonoom deel van Denemarken).',
  'In de laatste periode van het Precambrium, het Neoproterozoïcum van 900 tot 542 miljoen jaar (Ma) geleden, kende de aarde tijdens het Cryogenium twee ijstijden (figuur 2). Volgens het CBS (2024) daalt de uitstoot, maar de cijfers van het RIVM (2023) laten iets anders zien. Nederland (EU-lidstaat) houdt vast aan het Klimaatakkoord (artikel 6). De NOS meldde dit in 2007 (zie ook bijlage A). De EU (2007) stelde regels vast; de VNG reageerde daarop (tabel 3).',
].join('\n\n');

type Case = {
  name: string;
  text: string;
  list: string[];
  /** Aantal meldingen: in de tekst maar niet in de lijst. */
  left: number;
  /** Aantal meldingen: in de lijst maar niet in de tekst. */
  right: number;
  /** Aantal meldingen: maar één van de twee auteurs genoemd (standaard 0). */
  partial?: number;
  /** Aantal meldingen: haakje zonder jaar (standaard 0). */
  yearless?: number;
  /** Aantal meldingen: fout in de lijst zelf (standaard 0). */
  listIssues?: number;
  /** Tekst die bij de eerste melding links of bij de onvolledige melding moet staan. */
  shows?: string;
  /** Tekst die bij een melding rechts moet staan. */
  rightShows?: string;
  /** Aantal gevonden verwijzingen, om dubbele meldingen te vangen. */
  citations?: number;
  /** Verwacht voorstel bij een bijna-gelijke naam, zoals “Jansen (2020)”. */
  suggestion?: string;
  /** Verwacht geen voorstel bij een ontbrekende bron. */
  noSuggestion?: boolean;
};

const CASES: Case[] = [
  {
    name: 'twee auteurs, parenthetisch',
    text: 'Dit blijkt uit onderzoek (Jansen & De Vries, 2020).',
    list: [TWO],
    left: 0,
    right: 0,
  },
  {
    name: 'twee auteurs, alleen de tweede genoemd',
    text: 'Volgens De Vries (2020) is dit zo.',
    list: [TWO],
    left: 0,
    right: 0,
    partial: 1,
    shows: 'noem beide namen: Jansen & De Vries (2020)',
  },
  {
    name: 'twee auteurs, alleen de eerste genoemd',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020).',
    list: [TWO],
    left: 0,
    right: 0,
    partial: 1,
    shows: 'De Vries',
  },
  {
    name: 'twee auteurs, beide namen: geen melding',
    text: 'Jansen en De Vries (2020) schrijven dit.',
    list: [TWO],
    left: 0,
    right: 0,
    partial: 0,
  },
  {
    name: 'drie auteurs met komma en "en"',
    text: 'Jansen, De Vries en Bakker (2020) schrijven dit.',
    list: [THREE],
    left: 0,
    right: 0,
  },
  {
    name: 'et al. in de lopende tekst',
    text: 'Jansen et al. (2020) concluderen dit.',
    list: [FOUR],
    left: 0,
    right: 0,
  },
  {
    name: 'et al. met paginanummer',
    text: 'Jansen et al. (2020, p. 12) schrijven dit.',
    list: [FOUR],
    left: 0,
    right: 0,
  },
  {
    name: 'z.d. in de tekst en in de lijst',
    text: 'Jansen (z.d.) schrijft dit.',
    list: [NO_DATE],
    left: 0,
    right: 0,
  },
  {
    name: 'z.d. in een haakje',
    text: 'Dit blijkt uit onderzoek (Jansen, z.d.).',
    list: [NO_DATE],
    left: 0,
    right: 0,
  },
  {
    name: 'z.d. in de tekst, jaar in de lijst',
    text: 'Jansen (z.d.) schrijft dit.',
    list: [TWO],
    left: 1,
    right: 1,
    shows: '2020',
  },
  {
    name: 'jaar in de tekst, z.d. in de lijst',
    text: 'Jansen (2021) schrijft dit.',
    list: [NO_DATE],
    left: 1,
    right: 1,
    shows: 'z.d.',
  },
  {
    name: 'verkeerd jaartal, parenthetisch',
    text: 'Dit blijkt uit onderzoek (Jansen & De Vries, 2019).',
    list: [TWO],
    left: 1,
    right: 1,
    shows: 'staat in je lijst met 2020',
  },
  {
    name: 'verkeerd jaartal, in de lopende tekst',
    text: 'Jansen en De Vries (2019) schrijven dit.',
    list: [TWO],
    left: 1,
    right: 1,
    shows: '2019',
  },
  {
    name: 'twee bronnen in één haakje',
    text: 'Dit blijkt uit onderzoek (Jansen & De Vries, 2020; Bakker, 2021).',
    list: [TWO, BAKKER],
    left: 0,
    right: 0,
  },
  {
    name: 'inleiding voor de naam',
    text: 'Volgens het rapport van Jansen en De Vries (2020) is dit zo.',
    list: [TWO],
    left: 0,
    right: 0,
  },
  {
    name: 'regel in de lijst staat niet in de tekst',
    text: 'Dit blijkt uit onderzoek (Jansen & De Vries, 2020).',
    list: [TWO, BAKKER],
    left: 0,
    right: 1,
    rightShows: 'Bakker',
  },
  {
    name: 'bijna dezelfde achternaam telt niet',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020).',
    list: ['Jansenius, P. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
  },
  {
    name: 'naam die begint met dezelfde letters telt niet',
    text: 'Dit blijkt uit onderzoek (Jansenius, 2020).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
  },
  {
    name: 'zelfde auteur en jaar, juiste letter',
    text: 'Jansen (2020a) schrijft dit. Jansen (2020b) schrijft dat.',
    list: [YEAR_A, YEAR_B],
    left: 0,
    right: 0,
  },
  {
    name: 'zelfde auteur en jaar, letter verwisseld',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020b).',
    list: [YEAR_A],
    left: 1,
    right: 1,
    shows: 'staat in je lijst met 2020a',
  },
  {
    name: 'zelfde auteur en jaar met komma in één haakje',
    text: 'Uit beide stukken blijkt dit (Jansen, 2020a, 2020b).',
    list: [YEAR_A, YEAR_B],
    left: 0,
    right: 0,
  },
  {
    name: 'zelfde auteur en jaar met puntkomma in één haakje',
    text: 'Uit beide stukken blijkt dit (Jansen, 2020a; 2020b).',
    list: [YEAR_A, YEAR_B],
    left: 0,
    right: 0,
  },
  {
    name: 'zelfde auteur en jaar in de lopende tekst',
    text: 'Jansen (2020a, 2020b) schrijft hierover.',
    list: [YEAR_A, YEAR_B],
    left: 0,
    right: 0,
  },
  {
    name: 'zelfde auteur en jaar, tweede bron niet in de tekst',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020a).',
    list: [YEAR_A, YEAR_B],
    left: 0,
    right: 1,
    rightShows: '2020b',
  },
  {
    name: 'letter in de tekst, geen letter in de lijst',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020a).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 0,
    right: 0,
  },
  {
    name: 'verwijzing zonder jaar, bron staat in de lijst',
    text: 'Dit blijkt uit onderzoek (Jansen).',
    list: [TWO],
    left: 0,
    right: 0,
    yearless: 1,
    shows: 'Jansen',
  },
  {
    name: 'naam zonder jaar, niet in de lijst: geen melding',
    text: 'Dit blijkt uit onderzoek (Jansen).',
    list: [],
    left: 0,
    right: 0,
  },
  {
    name: 'plaatsnaam en afkorting tussen haakjes',
    text: 'Nederland (EU-lidstaat) en de EU (2007). De aarde is oud (Ma).',
    list: ['EU. (2007). Regels voor lidstaten.'],
    left: 0,
    right: 0,
  },
  {
    name: 'lange echte tekst met veel haakjes',
    text: REAL_TEXT,
    list: ['CBS. (2024). Cijfers over uitstoot.', 'RIVM. (2023). Rapport luchtkwaliteit.', 'EU. (2007). Regels voor lidstaten.'],
    left: 0,
    right: 0,
  },
  {
    name: 'haakje zonder jaar dekt de lijstregel',
    text: 'Dit blijkt uit onderzoek (Jansen).',
    list: ['Jansen, J. (2020). Eerste stuk.'],
    left: 0,
    right: 0,
    yearless: 1,
  },
  {
    name: 'afkorting zonder jaar: SPSS',
    text: 'Ik analyseerde de data (SPSS).',
    list: [],
    left: 0,
    right: 0,
  },
  {
    name: 'afkorting zonder jaar: AI',
    text: 'Dit is populair (AI).',
    list: [],
    left: 0,
    right: 0,
  },
  {
    name: 'afkorting zonder jaar: CBS',
    text: 'De cijfers dalen (CBS).',
    list: [],
    left: 0,
    right: 0,
  },
  {
    name: 'haakje dat geen naam is',
    text: 'Zie de tabel hierboven (zie ook de bijlage).',
    list: [],
    left: 0,
    right: 0,
  },
  {
    name: 'secundaire bron: alleen de gelezen bron telt',
    text: 'Dit blijkt (Jansen, 2020, zoals geciteerd in De Vries, 2021).',
    list: [DE_VRIES],
    left: 0,
    right: 0,
  },
  {
    name: 'twee bronnen zonder letter in de lijst',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020a).',
    list: ['Jansen, J. (2020). Eerste stuk.', 'Jansen, J. (2020). Tweede stuk.'],
    left: 0,
    right: 0,
    listIssues: 1,
    shows: 'Zet a en b achter het jaar',
  },
  {
    name: 'dezelfde regel twee keer in de lijst',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020).',
    list: ['Jansen, J. (2020). Eerste stuk.', 'Jansen, J. (2020). Eerste stuk.'],
    left: 0,
    right: 0,
    listIssues: 1,
    shows: 'staat twee keer in je lijst',
  },
  {
    name: 'twee bronnen zonder datum met z.d.-a en z.d.-b',
    text: 'Jansen (z.d.-a) schrijft dit. Jansen (z.d.-b) schrijft dat.',
    list: ['Jansen, J. (z.d.-a). Eerste stuk.', 'Jansen, J. (z.d.-b). Tweede stuk.'],
    left: 0,
    right: 0,
    citations: 2,
  },
  {
    name: 'organisatie met afkorting tussen haakjes',
    text: 'Volgens het Centraal Bureau voor de Statistiek (CBS, 2024) groeit het gebruik. De cijfers van het CBS (2024) bevestigen dat.',
    list: ['Centraal Bureau voor de Statistiek (CBS). (2024). Internetgebruik jongeren. CBS.'],
    left: 0,
    right: 0,
  },
  {
    name: 'orgaan met komma in de naam, lopende tekst',
    text: 'Het Ministerie van Onderwijs, Cultuur en Wetenschap (2023) stelt regels. Die regels gelden voor alle scholen (Ministerie van Onderwijs, Cultuur en Wetenschap, 2023).',
    list: [
      'Ministerie van Onderwijs, Cultuur en Wetenschap. (2023). Beleidskader digitaal onderwijs. OCW.',
    ],
    left: 0,
    right: 0,
  },
  {
    name: 'dezelfde bron tien keer genoemd: één verwijzing',
    text: 'Dit blijkt (Jansen, 2020). Jansen (2020) schrijft dit. En dit (Jansen, 2020). Nogmaals (Jansen, 2020). Ook hier (Jansen, 2020).',
    list: ['Jansen, J. (2020). Eerste stuk.'],
    left: 0,
    right: 0,
    citations: 1,
  },
  {
    name: 'document met de literatuurlijst onder een kop',
    text: [
      'Uit onderzoek blijkt dit (Jansen & De Vries, 2020). Ook Bakker (2021) noemt het.',
      '',
      'Literatuurlijst',
      'Bakker, T. (2021). Samenwerken aan beleid. Amsterdam University Press.',
      'Jansen, J., & De Vries, P. (2020). Samenwerken aan beleid. Boom.',
    ].join('\n'),
    list: [TWO, BAKKER],
    left: 0,
    right: 0,
    citations: 2,
  },
  {
    name: 'verwijzing breekt over een pagina-einde',
    text: [
      'Dit blijkt uit onderzoek (Jansen & De Vries,',
      'De digitale kloof in het Nederlandse onderwijs pagina 1',
      '',
      '2020). Daarna volgt meer tekst.',
    ].join('\n'),
    list: [TWO],
    left: 0,
    right: 0,
    citations: 1,
  },
  {
    name: 'naam met komma breekt over een pagina-einde',
    text: [
      'Dit blijkt uit onderzoek (Ministerie van Onderwijs, Cultuur en Wetenschap,',
      'De digitale kloof in het Nederlandse onderwijs pagina 1',
      '',
      '2023). Daarna volgt meer tekst.',
    ].join('\n'),
    list: [
      'Ministerie van Onderwijs, Cultuur en Wetenschap. (2023). Beleidskader digitaal onderwijs. OCW.',
    ],
    left: 0,
    right: 0,
    citations: 1,
  },
  {
    name: 'een auteur breekt over een pagina-einde',
    text: [
      'Dit blijkt uit onderzoek (Jansen,',
      'De digitale kloof in het Nederlandse onderwijs pagina 1',
      '',
      '2019). Daarna volgt meer tekst.',
    ].join('\n'),
    list: ['Jansen, J. (2019). De digitale kloof. Amsterdam University Press.'],
    left: 0,
    right: 0,
    citations: 1,
  },
  {
    name: 'pdf-tekst met de literatuurlijst op één lange regel',
    text: [
      'Uit onderzoek blijkt dit (Jansen & De Vries, 2020).',
      'Literatuurlijst Jansen, J., & De Vries, P. (2020). Samenwerken aan beleid. Boom. Bakker, T. (2021). Thuisonderwijs. Boom.',
    ].join(' '),
    list: [TWO],
    left: 0,
    right: 0,
    citations: 1,
  },
  {
    name: 'spelfout in de tekst: Janssen tegenover Jansen',
    text: 'Dit blijkt uit onderzoek (Janssen, 2020).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    suggestion: 'Jansen (2020)',
  },
  {
    name: 'spelfout in de lijst: Jansen tegenover Janssen',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020).',
    list: ['Janssen, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    suggestion: 'Janssen (2020)',
  },
  {
    name: 'tussenvoegsel ontbreekt: Vries tegenover De Vries',
    text: 'Dit blijkt uit onderzoek (Vries, 2020).',
    list: ['De Vries, P. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    suggestion: 'De Vries (2020)',
  },
  {
    name: 'twee letters verschil in een lange naam',
    text: 'Dit blijkt uit onderzoek (Vanderburg, 2020).',
    list: ['Vandenberg, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    suggestion: 'Vandenberg (2020)',
  },
  {
    name: 'bijna-gelijke naam met een ander jaar: geen voorstel',
    text: 'Dit blijkt uit onderzoek (Janssen, 2019).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    noSuggestion: true,
  },
  {
    name: 'te ver uiteen: geen voorstel',
    text: 'Dit blijkt uit onderzoek (Bakker, 2020).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 1,
    right: 1,
    noSuggestion: true,
  },
  {
    name: 'voorstel noemt beide auteurs',
    text: 'Dit blijkt uit onderzoek (Janssen, 2020).',
    list: [TWO],
    left: 1,
    right: 1,
    suggestion: 'Jansen & De Vries (2020)',
  },
  {
    name: 'scriptie van ruim duizend woorden',
    text: THESIS_TEXT,
    list: THESIS_LIST,
    left: 0,
    right: 0,
    citations: 23,
  },
];

let problems = 0;

function problem(message: string) {
  problems += 1;
  console.log(`  FOUT: ${message}`);
}

console.log('Controle van de lijstcontrole.\n');

for (const item of CASES) {
  const result = checkCoverage(
    item.text,
    item.list.map((plain) => entry(plain)),
  );
  const left = result.missingInList.length;
  const right = result.missingInText.length;
  const part = result.partial.length;
  const yearless = result.withoutYear.length;
  const issues = result.listIssues.length;
  const ok =
    left === item.left &&
    right === item.right &&
    part === (item.partial ?? 0) &&
    yearless === (item.yearless ?? 0) &&
    issues === (item.listIssues ?? 0) &&
    (item.citations === undefined || result.citations.length === item.citations);
  const messages = [
    ...result.missingInList,
    ...result.partial,
    ...result.withoutYear,
    ...result.listIssues.map((issue) => ({ label: issue, hint: '', fix: '' })),
  ].map((citation) =>
    [citation.label, 'hint' in citation ? citation.hint : '', 'fix' in citation ? citation.fix : '']
      .filter(Boolean)
      .join(' '),
  );
  const same = item.shows ? messages.some((message) => message.includes(item.shows ?? '')) : true;
  const rightOk = item.rightShows
    ? result.missingInText.some((missed) => missed.plain.includes(item.rightShows ?? ''))
    : true;
  const suggestion = result.missingInList[0]?.suggestion;
  const suggestionOk = item.suggestion
    ? suggestion?.label === item.suggestion
    : item.noSuggestion
      ? !suggestion
      : true;

  console.log(`${ok && same && rightOk && suggestionOk ? 'goed' : 'FOUT'}: ${item.name}`);
  console.log(`  “${item.text}”`);
  console.log(
    `  ${left} links, ${part} onvolledig, ${yearless} zonder jaar, ${issues} lijst, ${right} rechts ` +
      `(verwacht ${item.left}, ${item.partial ?? 0}, ${item.yearless ?? 0}, ${
        item.listIssues ?? 0
      }, ${item.right})`,
  );
  for (const citation of result.partial) {
    console.log(`    - onvolledig: ${citation.label} (${citation.fix})`);
  }
  for (const citation of result.withoutYear) {
    console.log(`    - zonder jaar: ${citation.label}`);
  }
  for (const issue of result.listIssues) {
    console.log(`    - lijst: ${issue}`);
  }
  if (left > 0) {
    for (const citation of result.missingInList) {
      console.log(`    - ${citation.label}${citation.hint ? ` (${citation.hint})` : ''}`);
    }
  }

  if (!ok) {
    problem(
      `${item.name}: ${left}/${part}/${yearless}/${issues}/${right}, verwacht ${item.left}/${
        item.partial ?? 0
      }/${item.yearless ?? 0}/${item.listIssues ?? 0}/${item.right}`,
    );
  }
  if (!same) problem(`${item.name}: melding zonder “${item.shows}”`);
  if (item.citations !== undefined && result.citations.length !== item.citations) {
    problem(`${item.name}: ${result.citations.length} verwijzingen, verwacht ${item.citations}`);
  }
  if (!rightOk) problem(`${item.name}: melding rechts zonder “${item.rightShows}”`);
  if (!suggestionOk) {
    problem(
      `${item.name}: voorstel ${suggestion ? `“${suggestion.label}”` : 'ontbreekt'}` +
        `${item.suggestion ? `, verwacht “${item.suggestion}”` : ', verwacht geen voorstel'}`,
    );
  }
}

console.log(problems === 0 ? '\nAlles goed.' : `\n${problems} probleem(en) gevonden.`);
process.exitCode = problems === 0 ? 0 : 1;
