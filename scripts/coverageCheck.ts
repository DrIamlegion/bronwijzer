/**
 * Controle van de lijstcontrole: past de tekst bij de literatuurlijst?
 *
 *   npm run check:coverage
 *
 * Elke regel noemt de tekst, de lijst en wat de controle moet melden.
 * left = verwijzingen die niet in de lijst staan, partial = verwijzingen die
 * maar één van de twee auteurs noemen, right = lijstregels die nergens in de
 * tekst staan. Zo blijven valse meldingen zichtbaar.
 */
import { checkCoverage } from '../src/lib/coverage';
import type { ListEntry } from '../src/lib/types';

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
  /** Tekst die bij de eerste melding links of bij de onvolledige melding moet staan. */
  shows?: string;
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
  },
  {
    name: 'bijna dezelfde achternaam telt niet',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020).',
    list: ['Jansenius, P. (2020). Samenwerken aan beleid.'],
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
    name: 'zelfde auteur en jaar in één haakje',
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
  },
  {
    name: 'letter in de tekst, geen letter in de lijst',
    text: 'Dit blijkt uit onderzoek (Jansen, 2020a).',
    list: ['Jansen, J. (2020). Samenwerken aan beleid.'],
    left: 0,
    right: 0,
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
  const ok = left === item.left && right === item.right && part === (item.partial ?? 0);
  const messages = [...result.missingInList, ...result.partial].map((citation) =>
    [citation.label, 'hint' in citation ? citation.hint : '', 'fix' in citation ? citation.fix : '']
      .filter(Boolean)
      .join(' '),
  );
  const same = item.shows ? messages.some((message) => message.includes(item.shows ?? '')) : true;

  console.log(`${ok && same ? 'goed' : 'FOUT'}: ${item.name}`);
  console.log(`  “${item.text}”`);
  console.log(
    `  ${left} links, ${part} onvolledig, ${right} rechts (verwacht ${item.left}, ${
      item.partial ?? 0
    } en ${item.right})`,
  );
  for (const citation of result.partial) {
    console.log(`    - onvolledig: ${citation.label} (${citation.fix})`);
  }
  if (left > 0) {
    for (const citation of result.missingInList) {
      console.log(`    - ${citation.label}${citation.hint ? ` (${citation.hint})` : ''}`);
    }
  }

  if (!ok) {
    problem(
      `${item.name}: ${left}/${part}/${right}, verwacht ${item.left}/${item.partial ?? 0}/${
        item.right
      }`,
    );
  }
  if (!same) problem(`${item.name}: melding zonder “${item.shows}”`);
}

console.log(problems === 0 ? '\nAlles goed.' : `\n${problems} probleem(en) gevonden.`);
process.exitCode = problems === 0 ? 0 : 1;
