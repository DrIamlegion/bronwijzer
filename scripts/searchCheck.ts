/**
 * Controle van de zoekterm en de treffers van de bronzoeker.
 *
 *   npm run check:search            zoekterm en echte treffers
 *   npm run check:search -- --offline   alleen de zoekterm, zonder internet
 */
import { contentWords, searchQuery, searchSources } from '../src/lib/find';

const live = !process.argv.includes('--offline');

type Case = {
  text: string;
  /**
   * 'hit' = minstens één treffer, 'none' = liever geen treffer dan een foute,
   * 'either' = alleen tonen (de API's geven niet elke keer dezelfde treffers).
   */
  expect: 'hit' | 'none' | 'either' | 'skip';
  exact?: string;
  note?: string;
};

const CASES: Case[] = [
  {
    text: 'Uit onderzoek van het CBS blijkt dat 78% van de volwassenen in 2024 online koopt.',
    expect: 'hit',
    exact: 'volwassenen online koopt',
    note: 'Algemene studies over online kopen; niet de CBS-cijfers zelf.',
  },
  {
    text: 'Nederlandse jongeren gebruiken steeds meer social media.',
    expect: 'hit',
    exact: 'jongeren social media',
  },
  {
    text: 'Steeds meer ouderen hebben moeite met digitale vaardigheden.',
    expect: 'hit',
  },
  {
    text: 'Het kabinet wil de energierekening voor huishoudens verlagen.',
    expect: 'hit',
  },
  {
    text: 'Studenten ervaren meer stress door de prestatiedruk op school.',
    expect: 'hit',
  },
  {
    text: 'Gemeenten bieden extra cursussen aan voor laaggeletterden.',
    expect: 'either',
    note: 'Soms wel, soms geen cursus voor laaggeletterden bij een gemeente.',
  },
  {
    text: 'De woningmarkt in Amsterdam is in tien jaar sterk veranderd.',
    expect: 'either',
    note: 'De treffers verschillen per zoekactie.',
  },
  {
    text: 'Kinderen die veel bewegen, slapen beter.',
    expect: 'hit',
  },
  {
    text: 'Volgens de Wereldgezondheidsorganisatie roken minder mensen dan ooit.',
    expect: 'none',
    note: 'Het WHO-rapport staat niet in deze databases; losse rookartikelen zijn te zwak.',
  },
  {
    text: 'De overheid moet meer doen aan klimaatverandering.',
    expect: 'hit',
  },
  {
    text: 'In het rapport van de Adviesraad staat dat gemeenten extra cursussen moeten aanbieden.',
    expect: 'skip',
  },
  {
    text: 'De school zag in 2023 een daling van het aantal aanmeldingen.',
    expect: 'skip',
  },
];

const FORBIDDEN = new Set([
  'de',
  'het',
  'een',
  'van',
  'dat',
  'die',
  'deze',
  'dit',
  'is',
  'zijn',
  'wordt',
  'worden',
  'blijkt',
  'onderzoek',
  'studie',
  'procent',
  'nederland',
  'nederlandse',
]);

let problems = 0;

function problem(message: string) {
  problems += 1;
  console.log(`  FOUT: ${message}`);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  console.log(live ? 'Controle met echte treffers.\n' : 'Alleen de zoekterm, zonder internet.\n');

  for (const item of CASES) {
    const words = contentWords(item.text);
    const query = searchQuery(item.text);
    console.log(`“${item.text}”`);
    console.log(`  zoekterm: ${query}${item.note ? `  (${item.note})` : ''}`);

    if (words.length === 0) problem('geen zoekwoorden');
    if (words.length > 4) problem('meer dan vier woorden');
    for (const word of words) {
      if (/^\d+$/.test(word)) problem(`getal in de zoekterm: ${word}`);
      if (FORBIDDEN.has(word.toLowerCase())) problem(`hol woord in de zoekterm: ${word}`);
      if (word.length < 3) problem(`te kort woord: ${word}`);
    }
    if (item.exact && query !== item.exact) problem(`verwacht “${item.exact}”`);

    if (live && item.expect !== 'skip') {
      let results = await searchSources(query).then((outcome) => outcome.results);
      let ok =
        item.expect === 'either'
          ? true
          : item.expect === 'hit'
            ? results.length > 0
            : results.length === 0;

      // De API's geven niet elke keer dezelfde treffers. Eén tweede poging.
      if (!ok) {
        await sleep(1500);
        results = await searchSources(query).then((outcome) => outcome.results);
        ok = item.expect === 'hit' ? results.length > 0 : results.length === 0;
      }

      const expectation =
        item.expect === 'hit'
          ? 'minstens één'
          : item.expect === 'none'
            ? 'geen'
            : 'geen eis';
      console.log(
        `  ${ok ? 'goed' : 'FOUT'}: ${results.length} treffer(s), verwacht ${expectation}`,
      );
      for (const result of results) {
        console.log(`    - [${result.provider}] ${result.year} ${result.title}`);
      }
      if (!ok) problem(`${results.length} treffers, verwacht ${item.expect}`);
      await sleep(1200);
    }
  }

  console.log(
    problems === 0 ? '\nAlles goed.' : `\n${problems} probleem(en) gevonden.`,
  );
  process.exitCode = problems === 0 ? 0 : 1;
}

void main();
