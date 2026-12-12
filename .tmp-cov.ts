import { checkCoverage } from './src/lib/coverage';
import type { ListEntry } from './src/lib/types';

const text = [
  'De Europese Unie (EU) is een uit 27 Europese landen bestaand statenverband. De bijdragen van de lidstaten zijn gerelateerd aan de omvang van de nationale economie, het bruto nationaal inkomen (BNI). De BNI-afdracht van elke lidstaat is van twee factoren afhankelijk. De begroting van de EU mag geen tekort hebben (zie bijlage). Deze zogeheten brexit was de eerste keer dat een geheel land uit de EU trad (in 1985 trad Groenland uit de EG, maar Groenland geldt als een autonoom deel van Denemarken).',
  'In de laatste periode van het Precambrium, het Neoproterozoïcum van 900 tot 542 miljoen jaar (Ma) geleden, kende de aarde tijdens het Cryogenium twee ijstijden (figuur 2). Volgens het CBS (2024) daalt de uitstoot, maar de cijfers van het RIVM (2023) laten iets anders zien. Nederland (EU-lidstaat) houdt vast aan het Klimaatakkoord (artikel 6). De NOS meldde dit in 2007 (zie ook bijlage A). De EU (2007) stelde regels vast; de VNG reageerde daarop (tabel 3).',
].join('\n\n');

const entries: ListEntry[] = ['CBS. (2024). Cijfers over uitstoot.', 'RIVM. (2023). Rapport luchtkwaliteit.', 'EU. (2007). Regels voor lidstaten.'].map(
  (plain) => ({ id: plain, runs: [{ text: plain }], plain, sortKey: '', origin: 'test' }),
);

const result = checkCoverage(text, entries);
console.log('zonder jaar:', result.withoutYear);
console.log('links:', result.missingInList);
console.log('rechts:', result.missingInText.map((e) => e.plain));
