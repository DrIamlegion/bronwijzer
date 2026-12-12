import { useEffect, useState } from 'react';
import { authorsLabel, buildFoundReference, fetchMetadata, linkedUrl } from '../lib/find';
import type { FoundSource } from '../lib/find';
import { plainText } from '../lib/apa';

type Props = {
  /** Het webadres of de DOI die in de zin staat. */
  link: string;
  onUse: (found: FoundSource) => void;
};

/**
 * Haalt alvast gegevens op voor een losse link in de tekst, zodat de student
 * niet zelf hoeft te zoeken. Er wordt niets aan het document veranderd.
 */
export function AutoSource({ link, onUse }: Props) {
  const [status, setStatus] = useState<'loading' | 'done' | 'error'>('loading');
  const [found, setFound] = useState<FoundSource | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    setFound(null);
    setNote('');
    fetchMetadata(link)
      .then((result) => {
        if (!alive) return;
        setFound(result.found);
        setNote(result.note);
        setStatus('done');
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setNote(error instanceof Error ? error.message : 'Ophalen lukte niet.');
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [link]);

  if (status === 'loading') {
    return (
      <div className="auto-source">
        <p className="auto-source-title">We zoeken de link alvast voor je op…</p>
        <p className="mini-hint">{link}</p>
      </div>
    );
  }

  if (status === 'error' || !found) {
    return (
      <div className="auto-source auto-source--soft">
        <p className="auto-source-title">De link is gevonden, maar de gegevens niet.</p>
        <p className="mini-hint">{note} Zoek de titel hieronder zelf, of vul de bron in bij ‘Snelle voorbeelden’.</p>
      </div>
    );
  }

  const built = buildFoundReference(found);
  return (
    <div className="auto-source">
      <p className="auto-source-title">Alvast opgehaald uit je link</p>
      <p className="auto-source-main">{found.title}</p>
      <p className="auto-source-meta">
        {authorsLabel(found)} · {found.year}
        {found.container ? ` · ${found.container}` : ''}
      </p>
      <p className="auto-source-ref">{plainText(built.runs)}</p>
      <div className="auto-source-actions">
        {linkedUrl(found) && (
          <a
            className="finder-link"
            href={linkedUrl(found)}
            target="_blank"
            rel="noreferrer noopener"
          >
            Open de link<span aria-hidden="true"> ↗</span>
          </a>
        )}
        <button type="button" className="btn btn--primary btn--xs" onClick={() => onUse(found)}>
          Gebruik deze bron voor deze zin
        </button>
      </div>
      <p className="mini-hint">Klopt het jaar of de titel niet? Pas de bron aan in je lijst.</p>
    </div>
  );
}
