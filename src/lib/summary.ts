import { citeFromPlain, parseAuthors } from './apa';
import { hasPassiveVoice } from './ai';
import { analyse } from './analyze';
import { checkCoverage } from './coverage';
import { checkEntry } from './entryCheck';
import type { ListEntry } from './types';

/**
 * Maakt een controle-samenvatting zonder de inhoud van het verslag.
 * Alleen aantallen, typen meldingen en de status van de bronnen komen erin.
 * Geen zinnen, geen citaten en geen stukken tekst uit het document.
 */

export type SummaryInput = {
  text: string;
  entries: ListEntry[];
  fileName?: string;
  hideFileName: boolean;
  date?: Date;
};

function shortLabel(entry: ListEntry): string {
  const cite = citeFromPlain(entry.plain);
  const surname = parseAuthors(cite.author)[0]?.surname || entry.sortKey;
  return cite.year ? `${surname} (${cite.year})` : surname;
}

export function buildControlSummary({
  text,
  entries,
  fileName,
  hideFileName,
  date = new Date(),
}: SummaryInput): string {
  const source = text.trim();
  const analysis = analyse(source);
  const coverage = source ? checkCoverage(source, entries) : null;
  const sentences = analysis.paragraphs.flatMap((paragraph) => paragraph.sentences);
  const passive = sentences.filter((sentence) => hasPassiveVoice(sentence.text)).length;

  const kinds = new Map<string, number>();
  for (const advice of analysis.advices) {
    const label =
      advice.kind === 'incomplete'
        ? advice.hasCitation
          ? 'Citaat of verwijzing zonder paginanummer'
          : 'Verwijzing zonder auteur'
        : advice.kind === 'quote'
          ? 'Citaat zonder bron'
          : advice.kind === 'url'
            ? 'Losse URL'
            : advice.kind === 'claim'
              ? 'Feit of cijfer zonder bron'
              : advice.kind === 'period'
                ? 'Punt vóór de bronvermelding'
                : advice.kind === 'ampersand'
                  ? '& buiten haakjes'
                  : advice.kind === 'enInside'
                    ? '‘en’ tussen haakjes'
                    : advice.kind === 'firstnames'
                      ? 'Voornamen in de verwijzing'
                      : advice.kind === 'year'
                        ? 'Verwijzing zonder jaar'
                        : 'Parafrase zonder bron';
    kinds.set(label, (kinds.get(label) ?? 0) + 1);
  }

  const coverageParts: Array<[string, number]> = coverage
    ? [
        ['Verwijzing zonder jaar', coverage.withoutYear.length],
        ['Ongelijke achternaam of halve verwijzing', coverage.partial.length],
        ['Verwijzing niet in de literatuurlijst', coverage.missingInList.length],
        ['Bron in de lijst, niet in de tekst', coverage.missingInText.length],
        ['Let op in de literatuurlijst', coverage.listIssues.length],
      ]
    : [];

  const kindTotal = [...kinds.values()].reduce((sum, value) => sum + value, 0);
  const coverageTotal = coverageParts.reduce((sum, [, value]) => sum + value, 0);
  const open = kindTotal + coverageTotal + passive + analysis.truncated;

  const lines: string[] = [
    'BronWijzer — controle-samenvatting',
    `Datum: ${new Intl.DateTimeFormat('nl-NL', { dateStyle: 'long' }).format(date)}`,
    hideFileName || !fileName ? 'Bestand: verborgen' : `Bestand: ${fileName}`,
    '',
    'Omvang',
    `- Woorden: ${analysis.stats.words}`,
    `- Zinnen: ${analysis.stats.sentences}`,
    '',
    'Controle',
    `- Zinnen met een complete bron: ${analysis.stats.ok}`,
    `- Verwijzingen in de tekst: ${coverage ? coverage.citations.length : 0}`,
    `- Open aandachtspunten: ${open}`,
  ];

  if (open === 0) {
    lines.push('  Geen open aandachtspunten gevonden.');
  } else {
    for (const [label, value] of [...kinds.entries(), ...coverageParts]) {
      if (value > 0) lines.push(`  - ${label}: ${value}`);
    }
    if (passive > 0) lines.push(`  - Lijdende vorm (passieve zinnen): ${passive}`);
    if (analysis.truncated > 0) {
      lines.push(`  - Nog niet getoond in de app: ${analysis.truncated}`);
    }
  }

  lines.push('', `Literatuurlijst (${entries.length} ${entries.length === 1 ? 'bron' : 'bronnen'})`);
  if (entries.length === 0) {
    lines.push('Geen bronnen in de lijst.');
  } else {
    entries.forEach((entry, index) => {
      const check = checkEntry(entry);
      const status = check.ok ? 'Compleet' : `Let op: ${check.problems.join(' ')}`;
      lines.push(`${index + 1}. ${shortLabel(entry)} — ${status}`);
    });
  }

  lines.push(
    '',
    'Deze samenvatting bevat geen zinnen of citaten uit het verslag. Alleen aantallen, meldingstypen en de status van de bronnen.',
  );

  return lines.join('\n');
}
