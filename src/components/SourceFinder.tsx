import { useEffect, useRef, useState } from 'react';
import { authorsLabel, linkedUrl, searchQuery, searchSources } from '../lib/find';
import type { FoundSource } from '../lib/find';

type Props = {
  sentence: string;
  onUse: (found: FoundSource) => void;
};

const KIND_LABEL: Record<string, string> = {
  article: 'Artikel',
  book: 'Boek',
  chapter: 'Hoofdstuk',
  report: 'Rapport',
  web: 'Webpagina',
};

/** Zoekt echte bronnen in OpenAlex, Crossref en Wikipedia. */
export function SourceFinder({ sentence, onUse }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(() => searchQuery(sentence));
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [results, setResults] = useState<FoundSource[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [usedKey, setUsedKey] = useState('');
  const controller = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  async function run(value: string) {
    const term = value.trim();
    if (!term) {
      setError('Vul eerst een zoekterm in.');
      return;
    }
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setStatus('loading');
    setError('');
    setResults([]);
    setErrors([]);
    try {
      const outcome = await searchSources(term, next.signal);
      if (next.signal.aborted) return;
      setResults(outcome.results);
      setErrors(outcome.errors);
      setStatus('done');
    } catch {
      if (next.signal.aborted) return;
      setError('Zoeken lukte niet. Controleer je internetverbinding.');
      setStatus('error');
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && status === 'idle') void run(query);
  }

  return (
    <div className="finder">
      <button
        type="button"
        className="btn btn--ghost btn--xs finder-toggle"
        onClick={toggle}
        aria-expanded={open}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="m16 16 4.5 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
        Zoek echte bron online
      </button>

      {open && (
        <div className="finder-panel">
          <form
            className="finder-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run(query);
            }}
          >
            <label className="field">
              <span className="field-label">Zoekterm</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Bijvoorbeeld: digitale vaardigheden ouderen"
              />
            </label>
            <button type="submit" className="btn btn--ghost btn--xs" disabled={status === 'loading'}>
              {status === 'loading' ? 'Bezig…' : 'Zoek'}
            </button>
          </form>
          <p className="finder-note">OpenAlex · Crossref · Wikipedia — gratis, zonder sleutel.</p>

          {error && <p className="alert">{error}</p>}

          {results.length > 0 && (
            <ul className="finder-results">
              {results.map((found) => (
                <li className="finder-result" key={found.key}>
                  <p className="finder-provider">
                    {found.provider} · {KIND_LABEL[found.kind] ?? 'Bron'} · {found.year}
                  </p>
                  <p className="finder-title">{found.title}</p>
                  <p className="finder-meta">{authorsLabel(found)}</p>
                  <div className="finder-actions">
                    {linkedUrl(found) && (
                      <a
                        className="finder-link"
                        href={linkedUrl(found)}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Open de bron
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn btn--primary btn--xs"
                      onClick={() => {
                        onUse(found);
                        setUsedKey(found.key);
                      }}
                    >
                      {usedKey === found.key ? 'Toegevoegd ✓' : 'Gebruik als APA-voorbeeld'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {status === 'done' && results.length === 0 && !error && (
            <p className="mini-hint">
              Geen bruikbare bron gevonden. Pas de zoekterm aan of zoek op een paar kernwoorden.
            </p>
          )}

          {errors.length > 0 && (
            <p className="mini-hint">Niet alle diensten antwoordden: {errors.join(' ')}</p>
          )}

          <p className="mini-hint">
            Dit zijn echte bronnen uit openbare databases. Controleer zelf of de bron bij je zin past.
          </p>
        </div>
      )}
    </div>
  );
}
