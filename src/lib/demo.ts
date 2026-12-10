import { toEntry } from './apa';
import { SOURCES } from './sources';
import type { ListEntry } from './types';

const DEMO_IDS = ['book-multi', 'web-org', 'report', 'news', 'podcast'];

/** Vijf bronnen die samen een realistische voorbeeldlijst geven. */
export function demoEntries(): ListEntry[] {
  return DEMO_IDS.flatMap((id, index) => {
    const source = SOURCES.find((item) => item.id === id);
    if (!source) return [];
    const built = source.build(source.example);
    return [
      toEntry(
        `demo-${index}-${id}`,
        built.reference,
        built.sortKey,
        `Voorbeeld · ${source.name}`,
      ),
    ];
  });
}
