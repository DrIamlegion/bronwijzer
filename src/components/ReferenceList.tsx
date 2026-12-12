import { useMemo, useState } from 'react';
import { addYearLetters, citeFromPlain, parseAuthors, referenceListHtml, runsToHtml } from '../lib/apa';
import { checkCoverage } from '../lib/coverage';
import { buildDocx, downloadBlob } from '../lib/docx';
import { checkEntry } from '../lib/entryCheck';
import type { ListEntry } from '../lib/types';
import { CopyButton, RefText } from './CopyButton';
import { ControlSummary } from './ControlSummary';
import { ImportSource } from './ImportSource';
import { Info } from './Info';

type Props = {
  entries: ListEntry[];
  text: string;
  fileName: string;
  onRemove: (id: string) => void;
  onAddDemo: () => void;
  onClear: () => void;
  /** Spring naar de plek van een verwijzing in de tekst. */
  onJump: (index: number) => void;
  /** Open de invulhulp met deze naam en dit jaar. */
  onPrefill: (author: string, year: string) => void;
  /** Voeg een geïmporteerde bron toe. */
  onAdd: (data: { runs: ListEntry['runs']; sortKey: string; origin: string }) => string | null;
};

/** Korte naam van een lijstregel, voor de controle. */
function entryLabel(entry: ListEntry): string {
  const cite = citeFromPlain(entry.plain);
  const surname = parseAuthors(cite.author)[0]?.surname || entry.sortKey;
  return cite.year ? `${surname} (${cite.year})` : surname;
}

/** De zin rond een plek in de tekst, kort genoeg voor een melding. */
function sentenceAt(text: string, index: number): string {
  let start = index;
  while (start > 0 && !/[.!?\n]/.test(text[start - 1])) start -= 1;
  let end = index;
  while (end < text.length && !/[.!?\n]/.test(text[end])) end += 1;
  const sentence = text.slice(start, end + 1).replace(/\s+/g, ' ').trim();
  return sentence.length > 140 ? `${sentence.slice(0, 137)}…` : sentence;
}

const collator = new Intl.Collator('nl', { sensitivity: 'base' });

export function ReferenceList({
  entries,
  text,
  fileName,
  onRemove,
  onAddDemo,
  onClear,
  onJump,
  onPrefill,
  onAdd,
}: Props) {
  const sorted = useMemo(
    () =>
      [...entries].sort(
        (a, b) => collator.compare(a.sortKey, b.sortKey) || collator.compare(a.plain, b.plain),
      ),
    [entries],
  );

  const numbered = useMemo(() => addYearLetters(sorted), [sorted]);
  const hasLetters = numbered.some((entry, index) => entry.plain !== sorted[index]?.plain);
  const fullText = numbered.map((entry) => entry.plain).join('\n');
  const fullHtml = referenceListHtml(numbered);

  const coverage = useMemo(
    () => (text.trim() ? checkCoverage(text, entries) : null),
    [text, entries],
  );
  const gaps = coverage
    ? coverage.missingInList.length +
      coverage.partial.length +
      coverage.withoutYear.length +
      coverage.listIssues.length +
      coverage.missingInText.length
    : 0;

  const [docxBusy, setDocxBusy] = useState(false);
  const [docxNote, setDocxNote] = useState('');

  async function downloadWord() {
    setDocxBusy(true);
    setDocxNote('');
    try {
      const blob = await buildDocx(numbered);
      downloadBlob(blob, 'literatuurlijst-apa7.docx');
      setDocxNote('Word-bestand gedownload. Je vindt het in je map Downloads.');
    } catch {
      setDocxNote('Het Word-bestand maken lukte niet. Probeer het nog een keer.');
    } finally {
      setDocxBusy(false);
    }
  }

  return (
    <div className="list-view">
      <ControlSummary text={text} entries={entries} fileName={fileName} />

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
          {sorted.length > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void downloadWord()}
              disabled={docxBusy}
            >
              {docxBusy ? 'Bezig met maken…' : 'Download als Word (.docx)'}
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={onAddDemo}>
            Voorbeeldbronnen toevoegen
          </button>
          <ImportSource onAdd={onAdd} />
          {sorted.length > 0 && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onClear}>
              Lijst leegmaken
            </button>
          )}
        </div>
        {docxNote && (
          <p className="mini-hint docx-note" role="status">
            {docxNote}
          </p>
        )}
        <p className="mini-hint">
          De lijst gaat met cursieve titels en een hanging indent naar je klembord.{' '}
          <Info text="Hanging indent: inspringende tweede regel, zoals je docent het wil zien." /> Plak hem in
          Word of Google Docs en de opmaak blijft staan. Je lijst wordt in deze browser bewaard.
        </p>

        {hasLetters && (
          <p className="mini-hint year-letter-hint">
            Twee bronnen van dezelfde auteur in hetzelfde jaar? De app zet zelf ‘a’ en ‘b’ achter het
            jaar, op volgorde van de titel. In je tekst schrijf je dan bijvoorbeeld (2026a) en
            (2026b). De oudste titel op alfabet staat vooraan.
          </p>
        )}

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
              {numbered.map((entry) => {
                const check = checkEntry(entry);
                return (
                <li className="apa-row" key={entry.id}>
                  <div className="apa-row-main">
                    <p className="apa-entry">
                      <RefText runs={entry.runs} />
                    </p>
                    <span className="apa-origin">{entry.origin}</span>
                    <p className={`entry-check ${check.ok ? 'entry-check--ok' : 'entry-check--warn'}`}>
                      {check.ok ? '✓ Compleet' : check.problems.join(' ')}
                    </p>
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
                );
              })}
            </ol>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Controle</p>
            <h2>Past je lijst bij je tekst?</h2>
          </div>
          <span className="pill">
            {!coverage
              ? 'Nog geen tekst'
              : gaps === 0
                ? 'Geen verschillen'
                : `${gaps} ${gaps === 1 ? 'verschil' : 'verschillen'}`}
          </span>
        </div>

        {!coverage ? (
          <p className="lede">
            Plak eerst je tekst bij ‘Tekst analyseren’. Dan vergelijkt de app elke verwijzing in je
            tekst met de regels in je lijst.
          </p>
        ) : (
          <>
            <p className="lede">
              De app herkent een verwijzing aan de achternaam en het jaartal. Lees de uitkomst zelf
              na, want een verwijzing kan ook anders geschreven zijn.
            </p>
            <div className="coverage-grid">
              {coverage.partial.length > 0 && (
                <div className="coverage-group coverage-group--wide">
                  <h3>Onvolledige verwijzing</h3>
                  <ul className="coverage-list">
                    {coverage.partial.map((citation) => (
                      <li key={`${citation.name}-${citation.year}`}>
                        <span className="coverage-line">
                          {citation.label}
                          <span className="coverage-hint"> — {citation.fix}</span>
                        </span>
                        <span className="coverage-snippet">
                          “{sentenceAt(text, citation.index)}”
                        </span>
                        <span className="coverage-actions">
                          <button
                            type="button"
                            className="coverage-link"
                            onClick={() => onJump(citation.index)}
                          >
                            Bekijk in tekst
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="coverage-group">
                <h3>In de tekst, niet in de lijst</h3>
                {coverage.missingInList.length === 0 ? (
                  <p className="mini-hint">
                    {coverage.withoutYear.length > 0
                      ? 'Elke verwijzing met een jaar staat in je lijst.'
                      : 'Elke gevonden verwijzing staat in je lijst.'}
                  </p>
                ) : (
                  <ul className="coverage-list">
                    {coverage.missingInList.map((citation) => {
                      const suggestion = citation.suggestion;
                      return (
                        <li key={`${citation.name}-${citation.year}`}>
                          <span className="coverage-line">
                            {citation.label}
                            {suggestion ? (
                              <span className="coverage-hint">
                                {' '}
                                — bron niet gevonden. Bedoel je misschien{' '}
                                <strong>{suggestion.label}</strong> uit je literatuurlijst?
                              </span>
                            ) : (
                              citation.hint && (
                                <span className="coverage-hint"> — {citation.hint}</span>
                              )
                            )}
                          </span>
                          <span className="coverage-snippet">
                            “{sentenceAt(text, citation.index)}”
                          </span>
                          <span className="coverage-actions">
                            <button
                              type="button"
                              className="coverage-link"
                              onClick={() => onJump(citation.index)}
                            >
                              Bekijk in tekst
                            </button>
                            <button
                              type="button"
                              className="coverage-link"
                              onClick={() =>
                                suggestion
                                  ? onPrefill(suggestion.name, suggestion.year)
                                  : onPrefill(citation.name, citation.year)
                              }
                            >
                              {suggestion ? `Neem ${suggestion.label} over` : 'Vul deze bron in'}
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="coverage-group">
                <h3>In de lijst, niet in de tekst</h3>
                {entries.length === 0 ? (
                  <p className="mini-hint">Je lijst is nog leeg.</p>
                ) : coverage.missingInText.length === 0 ? (
                  <p className="mini-hint">Elke regel in je lijst wordt in de tekst genoemd.</p>
                ) : (
                  <ul className="coverage-list">
                    {[...new Set(coverage.missingInText.map(entryLabel))].map((label) => (
                      <li key={label}>{label}</li>
                    ))}
                  </ul>
                )}
              </div>
              {coverage.withoutYear.length > 0 && (
                <div className="coverage-group coverage-group--wide">
                  <h3>Zonder jaar</h3>
                  <ul className="coverage-list">
                    {coverage.withoutYear.map((item) => (
                      <li key={`${item.label}-${item.index}`}>
                        <span className="coverage-line">
                          {item.label}
                          <span className="coverage-hint">
                            {' '}
                            — staat in je lijst, maar hier zonder jaar
                          </span>
                        </span>
                        <span className="coverage-snippet">“{sentenceAt(text, item.index)}”</span>
                        <span className="coverage-actions">
                          <button
                            type="button"
                            className="coverage-link"
                            onClick={() => onJump(item.index)}
                          >
                            Bekijk in tekst
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {coverage.listIssues.length > 0 && (
                <div className="coverage-group coverage-group--wide">
                  <h3>Let op in je lijst</h3>
                  <ul className="coverage-list">
                    {coverage.listIssues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <p className="mini-hint">
              Deze controle is een hulpmiddel, geen eindcontrole. Een bron die je in de tekst noemt
              maar vergeet in de lijst, blijft een fout.
            </p>
          </>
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
