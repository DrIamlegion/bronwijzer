import { useEffect, useMemo, useState } from 'react';
import { authorField, plainText, runsToHtml, todayIso } from '../lib/apa';
import { GROUPS, SOURCES, sourcesInGroup } from '../lib/sources';
import { authorsOf, fetchMetadata } from '../lib/find';
import type { FoundSource } from '../lib/find';
import type { Run } from '../lib/types';
import { CopyBlock, RefText } from './CopyButton';
import { ImportSource } from './ImportSource';
import { Info } from './Info';

type Props = {
  onAdd: (data: { runs: Run[]; sortKey: string; origin: string }) => string | null;
  /** Naam en jaar uit de lijstcontrole, om de velden alvast te vullen. */
  prefill: { author: string; year: string; key: number } | null;
};

export function SourceExplorer({ onAdd, prefill }: Props) {
  const [activeId, setActiveId] = useState(SOURCES[0].id);
  const source = SOURCES.find((item) => item.id === activeId) ?? SOURCES[0];
  const [values, setValues] = useState<Record<string, string>>({ ...SOURCES[0].example });
  const [identifier, setIdentifier] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupNote, setLookupNote] = useState<{ text: string; url?: string } | null>(null);

  // Vanuit de lijstcontrole: vul de velden met de naam en het jaar uit de tekst.
  useEffect(() => {
    if (!prefill) return;
    const target =
      SOURCES.find((item) => item.fields.some((field) => field.key === 'author')) ?? SOURCES[0];
    setActiveId(target.id);
    setValues({
      ...Object.fromEntries(target.fields.map((field) => [field.key, ''])),
      author: authorField(prefill.author),
      year: prefill.year,
    });
    setLookupError('');
    setLookupNote({
      text: `${prefill.author} (${prefill.year}) staat niet in je lijst. Vul de rest van de bron aan.`,
    });
  }, [prefill]);

  function chooseSource(id: string) {
    const next = SOURCES.find((item) => item.id === id) ?? SOURCES[0];
    setActiveId(next.id);
    setValues({ ...next.example });
    setLookupError('');
    setLookupNote(null);
  }

  function fillFromFound(found: FoundSource, note: string) {
    const targetId =
      found.kind === 'article'
        ? 'article'
        : found.kind === 'book'
          ? 'book-1'
          : found.year === 'z.d.'
            ? 'web-nodate'
            : 'web-author';
    const target = SOURCES.find((item) => item.id === targetId) ?? SOURCES[0];
    const allowed = new Set(target.fields.map((field) => field.key));
    const mapped: Record<string, string> = {};
    const put = (key: string, value?: string) => {
      if (allowed.has(key) && value) mapped[key] = value;
    };

    put('author', authorsOf(found));
    put('year', found.year === 'z.d.' ? '' : found.year);
    put('title', found.title);
    put('site', found.container);
    put('journal', found.container);
    put('paper', found.container);
    put('publisher', found.publisher);
    put('volume', found.volume);
    put('issue', found.issue);
    put('pages', found.pages);
    put('doi', found.doi || found.url);
    put('url', found.url);
    put('consult', todayIso());

    setActiveId(target.id);
    setValues({ ...Object.fromEntries(target.fields.map((field) => [field.key, ''])), ...mapped });
    setLookupNote({ text: note, url: found.url });
  }

  async function lookup() {
    setLookupBusy(true);
    setLookupError('');
    setLookupNote(null);
    try {
      const result = await fetchMetadata(identifier);
      fillFromFound(result.found, result.note);
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : 'Ophalen lukte niet.');
    } finally {
      setLookupBusy(false);
    }
  }

  const preview = useMemo(() => source.build(source.example), [source]);
  const built = useMemo(() => source.build(values), [source, values]);

  return (
    <div className="explorer">
      <aside className="catalog" aria-label="Brontypen">
        <p className="catalog-title">Kies een brontype</p>
        {GROUPS.map((group) => (
          <div className="catalog-group" key={group}>
            <p className="catalog-group-title">{group}</p>
            {sourcesInGroup(group).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`catalog-item${item.id === source.id ? ' is-active' : ''}`}
                onClick={() => chooseSource(item.id)}
                aria-current={item.id === source.id}
              >
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>

      <div className="catalog-select">
        <label>
          <span>Kies een brontype</span>
          <select value={source.id} onChange={(event) => chooseSource(event.target.value)}>
            {GROUPS.map((group) => (
              <optgroup label={group} key={group}>
                {sourcesInGroup(group).map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      <div className="explorer-main">
        <ImportSource onAdd={onAdd} />
        <section className="panel panel--lookup">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Snel invullen</p>
              <h2>Haal gegevens op met een DOI, link of ISBN</h2>
            </div>
            <span className="pill pill--soft">Crossref · OpenAlex · Wikipedia · OpenLibrary</span>
          </div>
          <p className="lede">
            Plak een DOI, webadres of ISBN. Wij zoeken de titel, de auteur en het jaartal op en vullen
            de velden hieronder in.
          </p>
          <form
            className="lookup-form"
            onSubmit={(event) => {
              event.preventDefault();
              void lookup();
            }}
          >
            <label className="field">
              <span className="field-label">DOI, link of ISBN</span>
              <input
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="10.1007/s41189-020-0382-8, https://nl.wikipedia.org/wiki/Digitale_kloof of 9789025456789"
                spellCheck={false}
              />
              <Info text="De vaste digitale code van een artikel, begint meestal met 10.xxxx." />
              <Info text="Een ISBN is het nummer op de achterkant van een boek. Wij halen de titel, auteur en uitgever bij OpenLibrary." />
            </label>
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={lookupBusy || !identifier.trim()}
            >
              {lookupBusy ? 'Bezig…' : 'Haal gegevens op'}
            </button>
          </form>

          {lookupError && <p className="alert">{lookupError}</p>}

          {lookupNote && (
            <p className="lookup-note">
              {lookupNote.text}{' '}
              {lookupNote.url && (
                <a href={lookupNote.url} target="_blank" rel="noreferrer noopener">
                  Bekijk de bron ↗
                </a>
              )}
            </p>
          )}
          <p className="mini-hint">
            De velden hieronder worden gevuld. Controleer de gegevens altijd zelf voordat je ze
            gebruikt.
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">{source.group}</p>
              <h2>{source.name}</h2>
            </div>
            <span className="pill pill--soft">Kant-en-klaar voorbeeld</span>
          </div>
          <p className="lede">{source.blurb}</p>

          <div className="example">
            <div className="example-col">
              <p className="kicker">In je tekst</p>
              <CopyBlock
                className="copyblock--flat"
                label="Tussen haakjes"
                text={`… ${preview.parenthetical}.`}
              >
                … {preview.parenthetical}.
              </CopyBlock>
              <CopyBlock
                className="copyblock--flat"
                label="In de lopende zin"
                text={`${preview.narrative} …`}
              >
                {preview.narrative} <span className="muted">…</span>
              </CopyBlock>
            </div>
            <div className="example-col">
              <p className="kicker">In je APA-lijst</p>
              <CopyBlock
                className="copyblock--flat copyblock--ref"
                label="Literatuurlijstregel"
                text={plainText(preview.reference)}
                html={runsToHtml(preview.reference)}
              >
                <span className="apa-entry">
                  <RefText runs={preview.reference} />
                </span>
              </CopyBlock>
            </div>
          </div>

          {preview.note && <p className="mini-hint">{preview.note}</p>}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Invulhulp</p>
              <h2>Vul je eigen gegevens in</h2>
            </div>
            <span className="pill pill--soft">Direct resultaat</span>
          </div>
          <p className="lede">
            Alleen de velden die bij dit brontype horen. Laat je een gegeven leeg, dan zie je een
            placeholder zoals [Auteur] of [Uitgever].
          </p>

          <div className="field-grid">
            {source.fields.map((field) => (
              <label className={`field${field.full ? ' field--full' : ''}`} key={field.key}>
                <span className="field-label">
                  {field.label}
                  {field.optional && <em className="optional">optioneel</em>}
                </span>
                <input
                  type={field.type === 'date' ? 'date' : 'text'}
                  value={values[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                />
                {field.hint && <small className="hint">{field.hint}</small>}
              </label>
            ))}
          </div>

          <div className="field-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setValues({ ...source.example })}
            >
              Voorbeeld invullen
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() =>
                setValues(Object.fromEntries(source.fields.map((field) => [field.key, ''])))
              }
            >
              Velden leegmaken
            </button>
          </div>

          <div className="output">
            <div className="output-col">
              <p className="output-title">Zo zet je het in je tekst</p>
              <CopyBlock label="Tussen haakjes" text={built.parenthetical}>
                {built.parenthetical}
              </CopyBlock>
              <CopyBlock label="In de lopende zin" text={built.narrative}>
                {built.narrative}
              </CopyBlock>
            </div>
            <div className="output-col">
              <p className="output-title">Zo zet je het in je APA-lijst</p>
              <CopyBlock
                className="copyblock--ref"
                label="Literatuurlijstregel"
                text={plainText(built.reference)}
                html={runsToHtml(built.reference)}
              >
                <span className="apa-entry">
                  <RefText runs={built.reference} />
                </span>
              </CopyBlock>
              <div className="advice-ref-actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={() =>
                    onAdd({
                      runs: built.reference,
                      sortKey: built.sortKey,
                      origin: source.name,
                    })
                  }
                >
                  + In mijn lijst
                </button>
              </div>
            </div>
          </div>

          {built.quote && (
            <div className="quote-block">
              <p className="kicker">{built.quote.label}</p>
              <CopyBlock label="Citaat in de tekst" text={built.quote.text}>
                {built.quote.text}
              </CopyBlock>
            </div>
          )}

          {built.note && <p className="mini-hint">{built.note}</p>}
        </section>
      </div>
    </div>
  );
}
