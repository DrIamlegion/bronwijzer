import { useState } from 'react';
import { importData, parseImports } from '../lib/import';
import type { ImportedSource } from '../lib/import';
import type { Run } from '../lib/types';

type Props = {
  onAdd: (data: { runs: Run[]; sortKey: string; origin: string }) => string | null;
};

/** Leest RIS, BibTeX of een APA-regel en zet de bron in de literatuurlijst. */
export function ImportSource({ onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [items, setItems] = useState<ImportedSource[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function read(value: string) {
    const parsed = parseImports(value);
    setItems(parsed);
    setError(
      parsed.length === 0
        ? 'Geen bron gevonden. Plak een RIS-bestand, BibTeX of een APA-regel.'
        : '',
    );
    setMessage('');
  }

  async function readFile(file: File) {
    const value = await file.text();
    setText(value);
    read(value);
  }

  function add(item: ImportedSource) {
    onAdd(importData(item));
    setMessage(`${item.label} staat in je literatuurlijst.`);
  }

  return (
    <div className="import-box">
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Importeer bron (RIS / BibTeX / APA-regel)
      </button>

      {open && (
        <div className="import-panel">
          <p className="mini-hint">
            Dit werkt in je browser. Je bestand of tekst gaat niet naar een server.
          </p>

          <label className="field">
            <span className="field-label">Bestand (.ris, .bib of .txt)</span>
            <input
              type="file"
              accept=".ris,.bib,.bibtex,.txt"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void readFile(file);
                event.target.value = '';
              }}
            />
          </label>

          <label className="field">
            <span className="field-label">Of plak hier je bron</span>
            <textarea
              rows={5}
              value={text}
              placeholder={'TY  - JOUR … of @article{…} of Jansen, J. (2020). …'}
              onChange={(event) => setText(event.target.value)}
            />
          </label>

          <div className="field-actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={() => read(text)}>
              Lees de bron
            </button>
          </div>

          {error && <p className="alert">{error}</p>}

          {items.length > 0 && (
            <>
              <ul className="import-list">
                {items.map((item, index) => (
                  <li key={`${item.label}-${index}`}>
                    <span>
                      {item.label} <em className="import-note">{item.source.name}</em>
                    </span>
                    <button type="button" className="coverage-link" onClick={() => add(item)}>
                      Voeg toe
                    </button>
                  </li>
                ))}
              </ul>
              {items.length > 1 && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => items.forEach((item) => add(item))}
                >
                  Voeg alle {items.length} toe
                </button>
              )}
            </>
          )}

          {message && <p className="coverage-hint">{message}</p>}
        </div>
      )}
    </div>
  );
}
