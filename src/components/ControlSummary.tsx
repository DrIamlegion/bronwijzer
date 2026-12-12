import { useMemo, useState } from 'react';
import type { ListEntry } from '../lib/types';
import { buildControlSummary } from '../lib/summary';
import { downloadBlob } from '../lib/docx';
import { CopyButton } from './CopyButton';

type Props = {
  text: string;
  entries: ListEntry[];
  fileName: string;
};

/**
 * Een rapport met alleen de controle-uitslag. De student kan het delen
 * zonder de tekst van het verslag weg te geven.
 */
export function ControlSummary({ text, entries, fileName }: Props) {
  const [open, setOpen] = useState(false);
  const [hideName, setHideName] = useState(false);
  const [note, setNote] = useState('');

  const report = useMemo(
    () => buildControlSummary({ text, entries, fileName, hideFileName: hideName }),
    [text, entries, fileName, hideName],
  );

  function downloadText() {
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, 'bronwijzer-controle-samenvatting.txt');
    setNote('Tekstbestand gedownload. Je vindt het in je map Downloads.');
  }

  return (
    <section className="panel panel--summary">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Delen</p>
          <h2>Controle-samenvatting</h2>
        </div>
        <span className="pill pill--soft">Zonder jouw tekst</span>
      </div>
      <p className="lede">
        Vraag feedback met alleen de uitslag. De samenvatting telt je woorden en zinnen, noemt de
        open aandachtspunten per type en laat de status van je bronnen zien. Geen enkele zin uit je
        verslag komt erin.
      </p>
      <button
        type="button"
        className="btn btn--primary btn--sm"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Verberg controle-samenvatting' : 'Deel controle-samenvatting (zonder jouw tekst)'}
      </button>

      {open && (
        <div className="summary-box">
          <label className="legend-filter summary-option">
            <input
              type="checkbox"
              checked={hideName}
              onChange={(event) => {
                setHideName(event.target.checked);
                setNote('');
              }}
            />
            Verberg de bestandsnaam
          </label>
          <pre
            className="summary-preview"
            aria-label="Voorbeeld van de controle-samenvatting"
            tabIndex={0}
          >
            {report}
          </pre>
          <div className="summary-actions">
            <CopyButton
              text={report}
              label="Kopieer samenvatting"
              copiedLabel="Samenvatting gekopieerd!"
            />
            <button type="button" className="btn btn--ghost btn--sm" onClick={downloadText}>
              Download als tekst (.txt)
            </button>
          </div>
          {note && (
            <p className="mini-hint" role="status">
              {note}
            </p>
          )}
          <p className="mini-hint">
            De app bewaart de samenvatting niet. Kopieer of download hem voordat je de pagina sluit.
          </p>
        </div>
      )}
    </section>
  );
}
