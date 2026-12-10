import { useMemo } from 'react';
import { referenceListHtml, runsToHtml } from '../lib/apa';
import type { ListEntry } from '../lib/types';
import { CopyButton, RefText } from './CopyButton';

type Props = {
  entries: ListEntry[];
  onRemove: (id: string) => void;
  onAddDemo: () => void;
  onClear: () => void;
};

const collator = new Intl.Collator('nl', { sensitivity: 'base' });

export function ReferenceList({ entries, onRemove, onAddDemo, onClear }: Props) {
  const sorted = useMemo(
    () =>
      [...entries].sort(
        (a, b) => collator.compare(a.sortKey, b.sortKey) || collator.compare(a.plain, b.plain),
      ),
    [entries],
  );

  const fullText = sorted.map((entry) => entry.plain).join('\n');
  const fullHtml = referenceListHtml(sorted);

  return (
    <div className="list-view">
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Voorbeeldoverzicht</p>
            <h2>Volledige APA 7-literatuurlijst</h2>
          </div>
          <span className="pill">
            {sorted.length} {sorted.length === 1 ? 'bron' : 'bronnen'}
          </span>
        </div>
        <p className="lede">
          Alle bronnen uit de analyse en de invulhulp, alfabetisch gesorteerd. Dit is een voorbeeld:
          kopieer de lijst en zet hem in je eigen document.
        </p>

        <div className="list-toolbar">
          <CopyButton
            text={fullText}
            html={fullHtml}
            label="Kopieer volledige APA-lijst"
            copiedLabel="Lijst gekopieerd!"
          />
          <button type="button" className="btn btn--ghost btn--sm" onClick={onAddDemo}>
            Voorbeeldbronnen toevoegen
          </button>
          {sorted.length > 0 && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onClear}>
              Lijst leegmaken
            </button>
          )}
        </div>
        <p className="mini-hint">
          De lijst gaat met cursieve titels en hanging indent naar je klembord. Plak hem in Word of
          Google Docs en de opmaak blijft staan.
        </p>

        {sorted.length === 0 ? (
          <div className="empty">
            <p className="empty-title">Je literatuurlijst is nog leeg</p>
            <p>
              Voeg bronnen toe met de knop ‘+ In mijn lijst’ bij de adviezen of bij de invulhulp.
              Hier zie je daarna één doorlopende lijst, net als in je werkstuk.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={onAddDemo}>
                Vul met vijf voorbeeldbronnen
              </button>
            </div>
          </div>
        ) : (
          <div className="apa-page">
            <h3 className="apa-title">Literatuurlijst</h3>
            <ol className="apa-list">
              {sorted.map((entry) => (
                <li className="apa-row" key={entry.id}>
                  <div className="apa-row-main">
                    <p className="apa-entry">
                      <RefText runs={entry.runs} />
                    </p>
                    <span className="apa-origin">{entry.origin}</span>
                  </div>
                  <div className="apa-row-actions">
                    <CopyButton text={entry.plain} html={runsToHtml(entry.runs)} label="Kopieer" />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemove(entry.id)}
                      aria-label="Bron uit de lijst verwijderen"
                      title="Verwijderen"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          d="M6 6l12 12M18 6L6 18"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="panel panel--rules">
        <h2>Regels die deze lijst volgt</h2>
        <ul className="rules">
          <li>
            Alfabetisch op achternaam van de eerste auteur of de organisatie. Bij een tussenvoegsel
            sorteert ‘De Vries’ onder de D.
          </li>
          <li>Een ampersand (&amp;) vóór de laatste auteur, met een komma ervoor.</li>
          <li>Boek-, rapport- en webpaginatitels staan cursief; artikeltitels niet.</li>
          <li>
            Geen datum? Dan (z.d.). Ontbreekt nog een gegeven, dan blijft de placeholder staan,
            zoals [Auteur] of [Paginanummer].
          </li>
          <li>Inspringing vanaf de tweede regel (hanging indent), net als in je werkstuk.</li>
          <li>Geen punt na een URL of DOI.</li>
        </ul>
      </section>
    </div>
  );
}
