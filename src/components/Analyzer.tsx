import { useEffect, useMemo, useRef, useState } from 'react';
import {
  citeFromPlain,
  inTextNames,
  parseAuthors,
  plainText,
  runsToHtml,
  sampleCitation,
  stripQuotes,
} from '../lib/apa';
import type { SampleSource } from '../lib/apa';
import { analyse, groupOf, PRACTICE_TEXT, SAMPLE_TEXT } from '../lib/analyze';
import type { Advice } from '../lib/analyze';
import { apaRule } from '../lib/apaRules';
import { readDocument, readPdfPages, ACCEPTED_TYPES } from '../lib/readFile';
import { findInPdfs, indexPdf } from '../lib/pdfSearch';
import type { PdfHit, SourcePdf } from '../lib/pdfSearch';
import { buildFoundReference, linkInText } from '../lib/find';
import type { FoundSource } from '../lib/find';
import { AutoSource } from './AutoSource';
import { PromptButton } from './PromptButton';
import { paraphraseStarters } from '../lib/ai';
import type { ListEntry, Run } from '../lib/types';
import { CopyBlock, RefText } from './CopyButton';
import { SourceFinder } from './SourceFinder';
import { AiPanel } from './AiPanel';

type Props = {
  entries: ListEntry[];
  active: boolean;
  /** Plek in de tekst waar de gebruiker naartoe wil springen. */
  focus: { index: number; key: number } | null;
  onAdd: (data: { runs: Run[]; sortKey: string; origin: string }) => string | null;
  onText: (text: string) => void;
  /** Naam van het geüploade verslag, voor de deelbare samenvatting. */
  onFileName: (name: string) => void;
};

const KIND_LABEL: Record<string, string> = {
  quote: 'Letterlijk overnemen (citaat)',
  claim: 'Feit of cijfer',
  paraphrase: 'In eigen woorden (parafrase)',
  incomplete: 'Verwijzing nog niet af',
  url: 'Losse URL',
  period: 'Punt vóór de bron',
  ampersand: '& in de lopende tekst',
  enInside: '‘en’ tussen haakjes',
  firstnames: 'Voornamen in de verwijzing',
  year: 'Jaartal ontbreekt',
};

const GROUP_LABEL: Record<string, string> = {
  action: 'Actie nodig',
  recommend: 'Bron aanbevolen',
  complete: 'Compleet',
};

type CardSource = { mode: 'new' } | { mode: 'entry'; entryId: string; page: string };

export function Analyzer({ entries, active, focus, onAdd, onText, onFileName }: Props) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  /** Tekst per pagina van een geüpload verslag-PDF. Blijft alleen in het geheugen. */
  const [docPages, setDocPages] = useState<string[] | null>(null);
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<number | null>(null);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [hideComplete, setHideComplete] = useState(false);
  /** null betekent: automatisch aan bij vier of meer punten. */
  const [focusMode, setFocusMode] = useState<boolean | null>(null);
  const [handled, setHandled] = useState<Record<number, boolean>>({});
  const [cardSources, setCardSources] = useState<Record<string, CardSource>>({});
  const [pdfs, setPdfs] = useState<SourcePdf[]>([]);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfApplied, setPdfApplied] = useState<Record<string, number>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<SampleSource>({
    author: 'De Vries, J.',
    year: '2024',
    title: '',
    page: '18',
  });

  const analysis = useMemo(() => analyse(text), [text]);

  // De literatuurlijst controleert of elke verwijzing ook in de lijst staat.
  useEffect(() => {
    onText(text);
  }, [text, onText]);

  useEffect(() => {
    onFileName(fileName);
  }, [fileName, onFileName]);

  // Zoek per punt in de bron-PDF's. Dit gebeurt lokaal en alleen in het geheugen.
  const pdfHits = useMemo(() => {
    const map = new Map<string, PdfHit>();
    if (pdfs.length === 0) return map;
    const sentences = analysis.paragraphs.flatMap((paragraph) => paragraph.sentences);
    for (const advice of analysis.advices) {
      const sentence = sentences.find((item) => item.id === advice.sentenceId);
      if (!sentence) continue;
      // Staat er al een paginanummer in de zin? Dan is er niets voor te stellen.
      if (/\bp{1,2}\.\s*[\d–-]/i.test(sentence.text)) continue;
      const hit = findInPdfs(pdfs, sentence.text);
      if (hit) map.set(advice.id, hit);
    }
    return map;
  }, [pdfs, analysis]);

  // Na een klik op “Bekijk in tekst”: zet de cursor op de verwijzing.
  useEffect(() => {
    if (!focus) return;
    setEditing(true);
    const timer = window.setTimeout(() => {
      const area = textRef.current;
      if (!area) return;
      area.focus();
      area.setSelectionRange(focus.index, Math.min(focus.index + 1, area.value.length));
      const lines = area.value.slice(0, focus.index).split('\n').length;
      const lineHeight = Number.parseFloat(window.getComputedStyle(area).lineHeight) || 22;
      area.scrollTop = Math.max(0, (lines - 3) * lineHeight);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [focus]);
  const cite = useMemo(() => sampleCitation(source), [source]);
  const adviceNumbers = useMemo(() => {
    const map = new Map<number, number>();
    analysis.advices.forEach((advice, index) => map.set(advice.sentenceId, index + 1));
    return map;
  }, [analysis.advices]);
  const visibleAdvices = useMemo(
    () => (onlyMissing ? analysis.advices.filter((advice) => !advice.hasCitation) : analysis.advices),
    [analysis.advices, onlyMissing],
  );
  const activeIndex = visibleAdvices.findIndex((advice) => advice.sentenceId === activeId);
  const focusOn = focusMode ?? visibleAdvices.length >= 4;
  const currentFocus = activeIndex >= 0 ? activeIndex : 0;
  const doneCount = visibleAdvices.filter((advice) => handled[advice.sentenceId]).length;
  const allDone = visibleAdvices.length > 0 && doneCount >= visibleAdvices.length;
  const shownAdvices =
    focusOn && visibleAdvices.length > 0 ? [visibleAdvices[currentFocus]] : visibleAdvices;

  useEffect(() => {
    if (!active) return;

    function fit() {
      const grid = splitRef.current;
      if (!grid) return;
      if (window.innerWidth <= 940) {
        grid.style.height = '';
        return;
      }
      const top = grid.getBoundingClientRect().top + window.scrollY;
      const height = window.innerHeight - top - 16;
      grid.style.height = `${Math.max(440, height)}px`;
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [active]);

  function scrollToCard(sentenceId: number) {
    const box = rightRef.current;
    const card = box?.querySelector<HTMLElement>(`[data-card="${sentenceId}"]`);
    if (!box || !card) return;
    const delta = card.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({ top: box.scrollTop + delta - 10, behavior: 'smooth' });
  }

  function scrollToSentence(sentenceId: number) {
    const box = leftRef.current;
    const sentence = box?.querySelector<HTMLElement>(`[data-sentence="${sentenceId}"]`);
    if (!box || !sentence) return;
    const delta = sentence.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({ top: box.scrollTop + delta - 90, behavior: 'smooth' });
  }

  /** Vink een punt af en ga meteen door naar het volgende punt. */
  function markHandled(advice: Advice) {
    setHandled((current) => ({ ...current, [advice.sentenceId]: true }));
    const index = visibleAdvices.findIndex((item) => item.sentenceId === advice.sentenceId);
    const next = visibleAdvices[index + 1];
    if (next) {
      setActiveId(next.sentenceId);
      window.requestAnimationFrame(() => scrollToCard(next.sentenceId));
    }
  }

  function openAdvice(sentenceId: number) {
    setActiveId(sentenceId);
    window.requestAnimationFrame(() => scrollToCard(sentenceId));
  }

  function step(delta: number) {
    if (visibleAdvices.length === 0) return;
    const base = activeIndex === -1 && focusOn ? 0 : activeIndex;
    const next =
      base === -1
        ? delta > 0
          ? 0
          : visibleAdvices.length - 1
        : Math.min(visibleAdvices.length - 1, Math.max(0, base + delta));
    const advice = visibleAdvices[next];
    setActiveId(advice.sentenceId);
    window.requestAnimationFrame(() => {
      scrollToCard(advice.sentenceId);
      scrollToSentence(advice.sentenceId);
    });
  }

  async function addPdfs(files: File[]) {
    const list = files.filter((file) => /\.pdf$/i.test(file.name));
    if (list.length === 0) {
      setPdfError('Kies een PDF-bestand.');
      return;
    }
    setPdfBusy(true);
    setPdfError('');
    try {
      const added: SourcePdf[] = [];
      for (const [index, file] of list.entries()) {
        const pages = await readPdfPages(file);
        if (!pages.some((page) => page.trim())) {
          setPdfError(`${file.name} bevat geen leesbare tekst. Is het een scan?`);
          continue;
        }
        added.push(indexPdf(`pdf-${Date.now()}-${index}`, file.name, pages));
      }
      if (added.length > 0) setPdfs((current) => [...current, ...added]);
    } catch {
      setPdfError('Het PDF-bestand kon niet worden gelezen.');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleFile(file: File) {
    setBusy(true);
    setError('');
    try {
      let content: string;
      if (file.name.toLowerCase().endsWith('.pdf')) {
        // Bewaar ook de pagina-index van het verslag, niet alleen de platte tekst.
        const pages = await readPdfPages(file);
        setDocPages(pages);
        content = pages.filter(Boolean).join('\n\n');
      } else {
        setDocPages(null);
        content = await readDocument(file);
      }
      if (!content.trim()) {
        setError(
          'Dit bestand bevat geen leesbare tekst. Is het een scan? Kopieer de tekst en plak die hier.',
        );
        return;
      }
      setText(content.trim());
      setFileName(file.name);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Het bestand kon niet worden gelezen.');
    } finally {
      setBusy(false);
    }
  }

  function cardSource(advice: Advice): CardSource {
    return cardSources[advice.id] ?? { mode: 'new' };
  }

  function citeFor(advice: Advice) {
    const config = cardSource(advice);
    if (config.mode === 'entry') {
      const entry = entries.find((item) => item.id === config.entryId);
      if (entry) {
        return sampleCitation({ ...citeFromPlain(entry.plain), page: config.page });
      }
    }
    return cite;
  }

  /** De naam, het jaar en de pagina van de bron die op deze kaart is gekozen. */
  function ruleContext(advice: Advice) {
    const config = cardSource(advice);
    if (config.mode === 'entry') {
      const entry = entries.find((item) => item.id === config.entryId);
      if (entry) {
        const parsed = citeFromPlain(entry.plain);
        return {
          name: inTextNames(parseAuthors(parsed.author), true),
          year: parsed.year,
          page: config.page,
        };
      }
    }
    return {
      name: inTextNames(parseAuthors(source.author), true),
      year: source.year,
      page: source.page,
    };
  }

  function setCardMode(advice: Advice, value: string) {
    setCardSources((current) => {
      const previous = current[advice.id];
      const page = previous && previous.mode === 'entry' ? previous.page : '';
      return {
        ...current,
        [advice.id]: value === 'new' ? { mode: 'new' } : { mode: 'entry', entryId: value, page },
      };
    });
  }

  function setCardPage(advice: Advice, page: string) {
    setCardSources((current) => {
      const existing = current[advice.id];
      if (!existing || existing.mode !== 'entry') return current;
      return { ...current, [advice.id]: { ...existing, page } };
    });
  }

  /** Zet het gevonden paginanummer in de verwijzing van deze kaart. */
  function applyPdfPage(advice: Advice, page: number) {
    const config = cardSource(advice);
    if (config.mode === 'entry') setCardPage(advice, String(page));
    else setSource((current) => ({ ...current, page: String(page) }));
    setPdfApplied((current) => ({ ...current, [advice.id]: page }));
  }

  /** De adviezen die bij dezelfde alinea horen als dit advies. */
  function paragraphAdvices(advice: Advice): Advice[] {
    const paragraph = analysis.paragraphs.find((item) =>
      item.sentences.some((sentence) => sentence.id === advice.sentenceId),
    );
    if (!paragraph) return [advice];
    const ids = new Set(paragraph.sentences.map((sentence) => sentence.id));
    return analysis.advices.filter((item) => ids.has(item.sentenceId));
  }

  /** Zet de gekozen bron op alle punten in dezelfde alinea. */
  function applyToParagraph(advice: Advice) {
    const config = cardSources[advice.id];
    if (!config || config.mode !== 'entry') return;
    setCardSources((current) => {
      const next = { ...current };
      for (const item of paragraphAdvices(advice)) {
        next[item.id] = {
          mode: 'entry',
          entryId: config.entryId,
          page: item.id === advice.id ? config.page : '',
        };
      }
      return next;
    });
  }

  function useFoundSource(advice: Advice, found: FoundSource) {
    const built = buildFoundReference(found);
    const id = onAdd({
      runs: built.runs,
      sortKey: built.sortKey,
      origin: `Gevonden via ${found.provider}`,
    });
    if (id) {
      setCardSources((current) => ({
        ...current,
        [advice.id]: { mode: 'entry', entryId: id, page: '' },
      }));
    }
  }

  function entryLabel(entry: ListEntry) {
    const parsed = citeFromPlain(entry.plain);
    const authors = parseAuthors(parsed.author);
    const name =
      authors.length === 0
        ? entry.sortKey
        : authors.length === 1
          ? authors[0].surname
          : authors.length === 2
            ? `${authors[0].surname} & ${authors[1].surname}`
            : `${authors[0].surname} et al.`;
    return parsed.year ? `${name} (${parsed.year})` : name;
  }

  const hasText = text.trim().length > 0;
  const docName = fileName || 'Geplakte tekst';

  return (
    <div className="analyze-grid" ref={splitRef}>
      <div className="col-left" ref={leftRef}>
        <section
          className="panel panel--doc"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
        >
          <div className="panel-head">
            <div>
              <p className="eyebrow">Stap 1</p>
              <h2>Jouw tekst</h2>
            </div>
            <span className="pill pill--ro">Alleen-lezen</span>
          </div>

          {!hasText && (
            <p className="lede">
              Plak je tekst of sleep een document hierheen. Wij lezen alleen mee en veranderen niets
              aan je bestand.
            </p>
          )}

          {hasText && !editing && (
            <div className="doc-compact">
              <span className="doc-compact-main">
                <span className="doc-compact-name">{docName}</span>
                <span className="doc-compact-meta">
                  {analysis.stats.words} woorden · {analysis.stats.sentences} zinnen ·{' '}
                  {analysis.stats.flagged} aandachtspunten
                  {docPages ? ` · pagina-index: ${docPages.length} pagina's` : ''}
                </span>
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setEditing(true)}
              >
                Tekst aanpassen / nieuw bestand
              </button>
            </div>
          )}

          {(editing || !hasText) && (
            <>
              <div className="doc-toolbar">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => fileInput.current?.click()}
                  disabled={busy}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {busy ? 'Bezig met lezen…' : 'Bestand kiezen'}
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPTED_TYPES}
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleFile(file);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setText(SAMPLE_TEXT);
                    setFileName('');
                    setDocPages(null);
                    setError('');
                    setEditing(false);
                  }}
                >
                  Voorbeeldtekst
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setText(PRACTICE_TEXT);
                    setFileName('');
                    setDocPages(null);
                    setError('');
                    setEditing(false);
                  }}
                >
                  Laad oefentekst (vind de 5 APA-fouten)
                </button>
                {hasText && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setEditing(false)}
                  >
                    Toon analyse
                  </button>
                )}
                {hasText && (
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      setText('');
                      setFileName('');
                      setDocPages(null);
                      setActiveId(null);
                      setError('');
                    }}
                  >
                    Wissen
                  </button>
                )}
              </div>

              <p className="file-note">
                {fileName ? (
                  <>
                    <strong>{fileName}</strong> is alleen uitgelezen in je browser. Het originele
                    bestand is niet gewijzigd.
                  </>
                ) : (
                  'Ondersteund: .txt, .md, .docx en .pdf. Bestanden blijven op je eigen computer.'
                )}
              </p>

              {error && <p className="alert">{error}</p>}

              <label className="paste-area">
                <span className="sr-only">Plak hier je tekst</span>
                <textarea
                  ref={textRef}
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    setFileName('');
                    setDocPages(null);
                  }}
                  onPaste={(event) => {
                    const pasted = event.clipboardData?.getData('text') ?? '';
                    if (pasted.trim().length >= 120) {
                      window.setTimeout(() => setEditing(false), 0);
                    }
                  }}
                  placeholder="Plak hier de tekst uit je document…"
                  rows={hasText ? 10 : 8}
                />
              </label>

              {!hasText && (
                <div className="dropzone">
                  <p>Of sleep hier een bestand</p>
                  <p className="muted">.txt, .md, .docx of .pdf</p>
                </div>
              )}
            </>
          )}

          {hasText && !editing && (
            <>
              {error && <p className="alert">{error}</p>}
              <div className="doc-body" aria-label="Je tekst, alleen-lezen">
                {analysis.paragraphs.map((paragraph, paragraphIndex) => (
                  <p className="doc-para" key={paragraphIndex}>
                    {paragraph.sentences.map((sentence) => {
                      const group = groupOf(sentence.kind);
                      if (!group || (group === 'complete' && hideComplete)) {
                        return <span key={sentence.id}>{sentence.text} </span>;
                      }
                      if (group === 'complete') {
                        return (
                          <span
                            key={sentence.id}
                            className="sent sent--complete"
                            title="Deze zin heeft al een volledige bron"
                          >
                            {sentence.text}
                            <span className="sent-ok" aria-hidden="true">
                              {' '}
                              ✓
                            </span>
                            <span className="sr-only"> (compleet: de bron staat er al)</span>
                          </span>
                        );
                      }
                      return (
                        <button
                          type="button"
                          key={sentence.id}
                          data-sentence={sentence.id}
                          className={`sent sent--${group}${
                            activeId === sentence.id ? ' is-active' : ''
                          }`}
                          onClick={() => openAdvice(sentence.id)}
                          title="Open het advies bij deze zin"
                          aria-label={`${sentence.text} — ${GROUP_LABEL[group]}, open het advies`}
                        >
                          {sentence.text}
                          <span className="sent-num" aria-hidden="true">
                            {adviceNumbers.get(sentence.id) ?? ''}
                          </span>
                        </button>
                      );
                    })}
                  </p>
                ))}
              </div>

              <div className="legend">
                <span className="legend-item">
                  <i className="dot dot--action" /> Actie nodig
                </span>
                <span className="legend-item">
                  <i className="dot dot--recommend" /> Bron aanbevolen
                </span>
                <span className="legend-item">
                  <i className="dot dot--complete" /> Compleet
                </span>
                <label className="legend-filter">
                  <input
                    type="checkbox"
                    checked={hideComplete}
                    onChange={(event) => setHideComplete(event.target.checked)}
                  />
                  Complete bronnen verbergen
                </label>
              </div>
            </>
          )}
        </section>

        <section className="panel panel--pdfs">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Paginanummer</p>
              <h2>Bron-PDF&apos;s</h2>
            </div>
            <span className="pill pill--soft">Alleen in je browser</span>
          </div>
          <p className="lede">
            Voeg de PDF van je bron toe. De app zoekt lokaal naar je citaat of frase en stelt het
            paginanummer voor.
          </p>
          <div className="pdf-toolbar">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => pdfInput.current?.click()}
              disabled={pdfBusy}
            >
              {pdfBusy ? 'Bezig met lezen…' : 'Bron-PDF toevoegen'}
            </button>
            <input
              ref={pdfInput}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              hidden
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                if (files.length > 0) void addPdfs(files);
                event.target.value = '';
              }}
            />
          </div>
          <p className="pdf-note">
            <strong>Blijft alleen in jouw browsergeheugen.</strong> De app slaat het bestand niet op
            en stuurt het niet weg.
          </p>
          {pdfError && <p className="alert">{pdfError}</p>}
          {pdfs.length > 0 && (
            <ul className="pdf-list">
              {pdfs.map((pdf) => (
                <li key={pdf.id}>
                  <span className="pdf-file">{pdf.name}</span>
                  <span className="pdf-pages">
                    {pdf.pages.length} {pdf.pages.length === 1 ? 'pagina' : "pagina's"}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${pdf.name} verwijderen`}
                    title="Verwijderen"
                    onClick={() => setPdfs((current) => current.filter((item) => item.id !== pdf.id))}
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
                </li>
              ))}
            </ul>
          )}
        </section>

        {hasText && (
          <div className="stats">
            <div className="stat">
              <span className="stat-num">{analysis.stats.words}</span>
              <span className="stat-label">woorden</span>
            </div>
            <div className="stat">
              <span className="stat-num">{analysis.stats.sentences}</span>
              <span className="stat-label">zinnen</span>
            </div>
            <div className="stat">
              <span className="stat-num">{analysis.stats.flagged}</span>
              <span className="stat-label">aandachtspunten</span>
            </div>
            <div className="stat">
              <span className="stat-num">{analysis.stats.ok}</span>
              <span className="stat-label">compleet</span>
            </div>
          </div>
        )}
      </div>

      <div className="col-right" ref={rightRef}>
        <section className="panel panel--advice">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Stap 2</p>
              <h2>Advies per punt</h2>
            </div>
            {analysis.advices.length > 0 && (
              <span className="pill">
                {onlyMissing && visibleAdvices.length !== analysis.advices.length
                  ? `${visibleAdvices.length} van ${analysis.advices.length} punten`
                  : `${analysis.advices.length} punten`}
              </span>
            )}
          </div>
          <p className="lede">
            Klik links op een gemarkeerde zin of blader hier met ‘Vorige’ en ‘Volgende’. Elk punt
            gebruikt de bron die jij kiest.
          </p>

          {analysis.advices.length > 0 && (
            <div className="advice-filterbar">
              <div className="advice-filter" role="group" aria-label="Filter de adviezen">
                <button
                  type="button"
                  aria-pressed={!onlyMissing}
                  onClick={() => setOnlyMissing(false)}
                >
                  Toon alles
                </button>
                <button
                  type="button"
                  aria-pressed={onlyMissing}
                  onClick={() => setOnlyMissing(true)}
                >
                  Alleen ontbrekende bronnen
                </button>
              </div>
              {entries.length > 0 && (
                <span className="advice-filter-hint">Kies per punt een bron uit je lijst</span>
              )}
            </div>
          )}

          {visibleAdvices.length > 0 && (
            <div className="focus-controls">
              <label className="focus-switch">
                <input
                  type="checkbox"
                  checked={focusOn}
                  onChange={(event) => setFocusMode(event.target.checked)}
                />
                <span>Focusmodus (1 punt tegelijk)</span>
              </label>
              {focusOn && (
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={() => setFocusMode(false)}
                >
                  Toon alle kaarten
                </button>
              )}
            </div>
          )}

          {focusOn && visibleAdvices.length > 0 && (
            <div className="focus-progress">
              <div className="focus-progress-head">
                <span className="focus-progress-text">
                  Punt {currentFocus + 1} van {visibleAdvices.length} —{' '}
                  {allDone ? 'Je hebt alle punten bekeken. Top!' : 'Je bent goed op weg!'}
                </span>
                <span className="focus-progress-count">{doneCount} afgevinkt</span>
              </div>
              <div
                className="focus-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={visibleAdvices.length}
                aria-valuenow={currentFocus + 1}
                aria-valuetext={`Punt ${currentFocus + 1} van ${visibleAdvices.length}`}
                aria-label="Voortgang van de adviezen"
              >
                <span style={{ width: `${((currentFocus + 1) / visibleAdvices.length) * 100}%` }} />
              </div>
              <p className="sr-only" aria-live="polite">
                Punt {currentFocus + 1} van {visibleAdvices.length}. {doneCount} van{' '}
                {visibleAdvices.length} afgevinkt.
              </p>
              <div className="focus-nav">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => step(-1)}
                  disabled={currentFocus === 0}
                >
                  ‹ Vorige
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => step(1)}
                  disabled={currentFocus >= visibleAdvices.length - 1}
                >
                  Volgende punt ›
                </button>
              </div>
            </div>
          )}

          {visibleAdvices.length > 0 && !focusOn && (
            <div className="advice-nav">
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={() => step(-1)}
                disabled={activeIndex <= 0}
              >
                ‹ Vorige
              </button>
              <span className="advice-nav-pos">
                {activeIndex >= 0
                  ? `Punt ${activeIndex + 1} van ${visibleAdvices.length}`
                  : `${visibleAdvices.length} punten`}
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={() => step(1)}
                disabled={activeIndex >= visibleAdvices.length - 1}
              >
                Volgende ›
              </button>
            </div>
          )}

          <AiPanel analysis={analysis} />

          <details className="source-box">
            <summary>
              <span className="source-box-title">Nieuwe bron voor de adviezen</span>
              <span className="source-box-value">
                {source.author || '[Auteur]'} ({source.year || 'z.d.'}) · aanpassen
              </span>
            </summary>
            <div className="field-grid field-grid--tight">
              <label className="field">
                <span>Auteur (achternaam, voorletters)</span>
                <input
                  value={source.author}
                  onChange={(event) => setSource({ ...source, author: event.target.value })}
                  placeholder="De Vries, J."
                />
              </label>
              <label className="field">
                <span>Jaar</span>
                <input
                  value={source.year}
                  onChange={(event) => setSource({ ...source, year: event.target.value })}
                  placeholder="2024"
                />
              </label>
              <label className="field">
                <span>Titel (voor de literatuurlijst)</span>
                <input
                  value={source.title}
                  onChange={(event) => setSource({ ...source, title: event.target.value })}
                  placeholder="Titel van de bron"
                />
              </label>
              <label className="field">
                <span>Paginanummer of paragraaf</span>
                <input
                  value={source.page}
                  onChange={(event) => setSource({ ...source, page: event.target.value })}
                  placeholder="18 of par. 1"
                />
                <small>Webpagina zonder paginanummer? Vul ‘par. 1’ in.</small>
              </label>
            </div>
          </details>

          {!hasText && (
            <div className="empty">
              <p className="empty-title">Nog geen tekst om te bekijken</p>
              <p>
                Plak links je tekst of kies een bestand. Daarna zie je per zin een advies met twee
                varianten voor in de tekst en de bijbehorende regel voor je literatuurlijst.
              </p>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setText(SAMPLE_TEXT);
                  setFileName('');
                  setEditing(false);
                }}
              >
                Bekijk een voorbeeldtekst
              </button>
            </div>
          )}

          {hasText && analysis.advices.length === 0 && (
            <div className="empty">
              <p className="empty-title">Geen aandachtspunten gevonden</p>
              <p>
                In deze tekst hebben we geen zinnen gevonden waar duidelijk een bron ontbreekt.
                Controleer zelf nog of elke verwijzing ook in je literatuurlijst staat.
              </p>
            </div>
          )}

          {hasText && analysis.advices.length > 0 && visibleAdvices.length === 0 && (
            <div className="empty">
              <p className="empty-title">Alle punten hebben al een bron</p>
              <p>Kies ‘Toon alles’ om ook de punten met een onvolledige verwijzing te zien.</p>
            </div>
          )}

          {shownAdvices.map((advice) => {
            const sentence = analysis.paragraphs
              .flatMap((paragraph) => paragraph.sentences)
              .find((item) => item.id === advice.sentenceId);
            const sentenceText = stripQuotes(sentence?.text ?? '');
            const config = cardSource(advice);
            const picked = config.mode === 'entry' ? config : null;
            const pickedEntry = picked ? entries.find((item) => item.id === picked.entryId) : null;
            const current = citeFor(advice);
            const ruleSource = ruleContext(advice);
            const rule = apaRule(advice.kind, ruleSource);
            const pdfHit = pdfHits.get(advice.id);
            const referenceRuns = pickedEntry ? pickedEntry.runs : current.reference;
            const referenceText = pickedEntry ? pickedEntry.plain : plainText(current.reference);

            return (
              <article
                key={advice.id}
                id={advice.id}
                data-card={advice.sentenceId}
                className={`advice-card advice-card--${advice.group}${
                  activeId === advice.sentenceId ? ' is-active' : ''
                }`}
              >
                <div className="advice-top">
                  <span className={`badge badge--${advice.group}`}>
                    <i className="dot" /> {KIND_LABEL[advice.kind] ?? advice.badge}
                  </span>
                  <span className="advice-where">
                    Punt {focusOn ? currentFocus + 1 : (adviceNumbers.get(advice.sentenceId) ?? 1)} ·{' '}
                    {GROUP_LABEL[advice.group]}
                  </span>
                </div>

                <p className="advice-sentence">“{sentenceText}”</p>

                {advice.blockQuote && (
                  <p className="advice-tip">
                    Dit citaat heeft 40 woorden of meer. Volgens APA 7 maak je hier een
                    inspringend blokcitaat zonder aanhalingstekens van, met de bronvermelding ná
                    de punt.
                  </p>
                )}
                {advice.periodBeforeCitation && advice.kind !== 'period' && (
                  <p className="advice-tip">
                    De punt staat vóór de bronvermelding. Zet de punt na de haakjes: …
                    verantwoordelijk voor (Auteur, 2021).
                  </p>
                )}
                {advice.ampersand && advice.kind !== 'ampersand' && (
                  <p className="advice-tip">
                    Gebruik ‘&amp;’ alleen tussen haakjes. In de lopende tekst schrijf je ‘en’.
                  </p>
                )}
                {advice.enInside && advice.kind !== 'enInside' && (
                  <p className="advice-tip">
                    Tussen haakjes schrijf je ‘&amp;’, niet ‘en’: (Jansen &amp; De Vries, 2021).
                  </p>
                )}
                {advice.firstNames && advice.kind !== 'firstnames' && (
                  <p className="advice-tip">
                    In de tekst staat alleen de achternaam, zonder voornamen: (Van Oudenhoven,
                    2019).
                  </p>
                )}

                {pdfHit && (
                  <div className="pdf-hit" role="status">
                    <p>
                      Gevonden in <strong>{pdfHit.fileName}</strong> op{' '}
                      <strong>pagina {pdfHit.page}</strong>.
                    </p>
                    {pdfApplied[advice.id] === pdfHit.page ? (
                      <p className="pdf-hit-done">✓ p. {pdfHit.page} staat nu in je verwijzing.</p>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--primary btn--xs"
                        onClick={() => applyPdfPage(advice, pdfHit.page)}
                      >
                        Klik om p. {pdfHit.page} toe te voegen aan je verwijzing
                      </button>
                    )}
                  </div>
                )}

                {linkInText(sentenceText) && (
                  <AutoSource
                    link={linkInText(sentenceText)}
                    onUse={(found) => useFoundSource(advice, found)}
                  />
                )}

                <SourceFinder
                  sentence={sentenceText}
                  onUse={(found) => useFoundSource(advice, found)}
                />

                {entries.length > 0 && (
                  <div className={`card-source${picked ? '' : ' card-source--solo'}`}>
                    <label className="field">
                      <span className="field-label">Bron voor deze zin</span>
                      <select
                        value={picked ? picked.entryId : 'new'}
                        onChange={(event) => setCardMode(advice, event.target.value)}
                      >
                        <option value="new">Nieuwe bron (eigen gegevens)</option>
                        {entries.map((entry) => (
                          <option value={entry.id} key={entry.id}>
                            {entryLabel(entry)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {picked && (
                      <label className="field">
                        <span className="field-label">Pagina of paragraaf</span>
                        <input
                          value={picked.page}
                          onChange={(event) => setCardPage(advice, event.target.value)}
                          placeholder="18 of par. 1"
                        />
                        <span className="mini-hint">
                          Webpagina zonder pagina? Vul ‘par. 1’ in.
                        </span>
                      </label>
                    )}
                    {picked && paragraphAdvices(advice).length > 1 && (
                      <div className="card-source-extra">
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          onClick={() => applyToParagraph(advice)}
                        >
                          Gebruik deze bron voor de hele alinea (
                          {paragraphAdvices(advice).length} punten)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="advice-block">
                  <h3>Waarom hier een bron?</h3>
                  <p>{advice.reason}</p>
                </div>

                <details className="apa-rule">
                  <summary>
                    <span>Waarom moet dit? (APA 7-regel &amp; voorbeeld)</span>
                    <span className="apa-rule-meta">
                      {ruleSource.name} ({ruleSource.year})
                    </span>
                  </summary>
                  <div className="apa-rule-body">
                    <p className="apa-rule-line">{rule.rule}</p>
                    <ul className="apa-rule-list">
                      <li className="apa-rule-example apa-rule-example--wrong">
                        <span className="apa-rule-mark" aria-hidden="true">
                          ✗
                        </span>
                        <span>
                          <strong>Fout:</strong> “{rule.wrong}”
                        </span>
                      </li>
                      <li className="apa-rule-example apa-rule-example--right">
                        <span className="apa-rule-mark" aria-hidden="true">
                          ✓
                        </span>
                        <span>
                          <strong>Goed:</strong> “{rule.right}”
                        </span>
                      </li>
                    </ul>
                  </div>
                </details>

                <div className="advice-block">
                  <h3>Twee varianten voor in de tekst</h3>
                  <CopyBlock label="Tussen haakjes, aan het eind" text={current.parenthetical}>
                    {current.parenthetical}
                  </CopyBlock>
                  <CopyBlock label="In de lopende zin" text={current.narrative}>
                    {current.narrative} <span className="muted">…</span>
                  </CopyBlock>
                  <p className="mini-hint">
                    De lopende variant zet je aan het begin van de zin. De haakjes-variant zet je
                    vlak voor de punt.
                  </p>
                </div>

                <div className="advice-block">
                  <h3>Letterlijk overnemen of in eigen woorden?</h3>
                  <div className="compare">
                    <div className="compare-col">
                      <span className="compare-tag">In eigen woorden (parafrase)</span>
                      <p>
                        Je vertelt het idee van iemand anders in je eigen woorden. Geen
                        aanhalingstekens nodig, wél een bron.
                      </p>
                      <p className="compare-example">… {current.shortParenthetical}</p>
                    </div>
                    <div className="compare-col compare-col--quote">
                      <span className="compare-tag">Letterlijk overnemen (citaat)</span>
                      <p>
                        Je neemt een zin woord voor woord over. Zet hem tussen aanhalingstekens en
                        vermeld altijd het paginanummer.
                      </p>
                      <p className="compare-example">“…” {current.parenthetical}</p>
                    </div>
                  </div>
                  <p className="mini-hint">{advice.hint}</p>
                </div>

                <div className="advice-block">
                  <h3>Begin je zin zo</h3>
                  <p className="mini-hint">
                    Vul [Auteur] en [Jaar] in met de bron die je gebruikt. Klik op een starter om
                    hem te kopiëren.
                  </p>
                  <div className="starters">
                    {paraphraseStarters().map((starter) => (
                      <CopyBlock key={starter.label} label={starter.label} text={starter.text}>
                        {starter.text}
                      </CopyBlock>
                    ))}
                  </div>
                  <PromptButton sentence={sentenceText} />
                </div>

                <div className="advice-block advice-block--ref">
                  <h3>Zo ziet het in je APA-lijst</h3>
                  <CopyBlock
                    label="Literatuurlijstregel"
                    className="copyblock--ref"
                    text={referenceText}
                    html={runsToHtml(referenceRuns)}
                  >
                    <span className="apa-entry">
                      <RefText runs={referenceRuns} />
                    </span>
                  </CopyBlock>
                  <div className="advice-ref-actions">
                    {picked ? (
                      <span className="mini-hint">Deze bron staat al in je literatuurlijst.</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() =>
                          onAdd({
                            runs: current.reference,
                            sortKey: current.sortKey,
                            origin: 'Uit de analyse',
                          })
                        }
                      >
                        + In mijn lijst
                      </button>
                    )}
                  </div>
                </div>

                <div className="advice-done">
                  <button
                    type="button"
                    className={`btn btn--ghost btn--sm${handled[advice.sentenceId] ? ' is-done' : ''}`}
                    onClick={() => markHandled(advice)}
                  >
                    {handled[advice.sentenceId] ? 'Afgevinkt ✓' : 'Afgevinkt / Overslaan'}
                  </button>
                  <span className="mini-hint">Klaar met dit punt? Ga dan naar het volgende.</span>
                </div>
              </article>
            );
          })}

          {analysis.truncated > 0 && (
            <p className="mini-hint">
              Nog {analysis.truncated} aandachtspunten niet getoond. Kort je tekst in of controleer
              de rest zelf.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
