import { useEffect, useRef, useState } from 'react';
import { plainText } from './lib/apa';
import type { ListEntry, Run } from './lib/types';
import { Analyzer } from './components/Analyzer';
import { SourceExplorer } from './components/SourceExplorer';
import { ReferenceList } from './components/ReferenceList';
import { demoEntries } from './lib/demo';
import { Checklist } from './components/Checklist';
import { ApaCheatSheet } from './components/ApaCheatSheet';
import { Guide } from './components/Guide';

const TABS = [
  { id: 'analyse', title: 'Tekst analyseren', sub: 'Plak of upload je document' },
  { id: 'voorbeelden', title: 'Snelle voorbeelden', sub: 'Kies een brontype en vul in' },
  { id: 'lijst', title: 'Literatuurlijst', sub: 'Eén overzicht van je hele lijst' },
  { id: 'uitleg', title: 'Uitleg', sub: 'Hoe de app werkt' },
] as const;

type TabId = (typeof TABS)[number]['id'];

type Toast = { text: string; list?: boolean };

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}`;
}

/** De lijst blijft bewaard in deze browser, zodat hij niet verdwijnt bij herladen. */
const STORAGE_KEY = 'bronwijzer-lijst-v1';

/** De leesmodus blijft bewaard, zodat de keuze na herladen terugkomt. */
const READ_KEY = 'bronwijzer-leesmodus-v1';

function loadReading(): boolean {
  try {
    return localStorage.getItem(READ_KEY) === 'aan';
  } catch {
    return false;
  }
}

function isEntry(value: unknown): value is ListEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<ListEntry>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.plain === 'string' &&
    typeof entry.sortKey === 'string' &&
    typeof entry.origin === 'string' &&
    Array.isArray(entry.runs) &&
    entry.runs.every((run) => typeof run?.text === 'string')
  );
}

function loadEntries(): ListEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [tab, setTab] = useState<TabId>('analyse');
  const [reading, setReading] = useState(loadReading);
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [entries, setEntries] = useState<ListEntry[]>(loadEntries);
  const [docText, setDocText] = useState('');
  const [docName, setDocName] = useState('');
  const [focus, setFocus] = useState<{ index: number; key: number } | null>(null);
  const [prefill, setPrefill] = useState<{ author: string; year: string; key: number } | null>(
    null,
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Opslag kan geblokkeerd zijn; de lijst werkt dan gewoon in het geheugen.
    }
  }, [entries]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('is-reading', reading);
    try {
      localStorage.setItem(READ_KEY, reading ? 'aan' : 'uit');
    } catch {
      // Opslag kan geblokkeerd zijn; de leesmodus werkt dan alleen deze keer.
    }
  }, [reading]);

  function notify(text: string, list = false) {
    setToast({ text, list });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }

  function addEntry(data: { runs: Run[]; sortKey: string; origin: string }): string | null {
    const plain = plainText(data.runs);
    const existing = entries.find((entry) => entry.plain === plain);
    if (existing) {
      notify('Deze bron staat al in je literatuurlijst.', true);
      return existing.id;
    }
    const id = newId();
    setEntries((current) => [...current, { id, plain, ...data }]);
    notify('Toegevoegd aan je literatuurlijst.', true);
    return id;
  }

  function removeEntry(id: string) {
    setEntries((current) => current.filter((entry) => entry.id !== id));
    notify('Bron verwijderd uit je voorbeeldlijst.');
  }

  function addDemo() {
    const current = new Set(entries.map((entry) => entry.plain));
    const fresh = demoEntries().filter((entry) => !current.has(entry.plain));
    if (fresh.length === 0) {
      notify('De voorbeeldbronnen staan al in je lijst.', true);
      return;
    }
    setEntries((prev) => [...prev, ...fresh]);
    notify(`${fresh.length} voorbeeldbronnen toegevoegd.`, true);
  }

  function clearList() {
    setEntries([]);
    notify('Je voorbeeldlijst is leeg.');
  }

  /** Pijltjes, Home en End wisselen van tab, zoals bij een tablist hoort. */
  function onTabKey(event: React.KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const edge = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : -1;
    if (step === 0 && edge === -1) return;
    event.preventDefault();
    const index = TABS.findIndex((item) => item.id === tab);
    const next = edge >= 0 ? edge : (index + step + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]',
    );
    buttons?.[next]?.focus();
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            A<sup>7</sup>
          </span>
          <span className="brand-text">
            <span className="brand-name">BronWijzer</span>
            <span className="brand-sub">Hulpmiddel voor APA 7-bronvermelding</span>
          </span>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`read-toggle${reading ? ' is-on' : ''}`}
            aria-pressed={reading}
            onClick={() => setReading((value) => !value)}
            title="Grotere tekst met meer ruimte tussen de regels"
          >
            <span className="read-toggle-aa" aria-hidden="true">
              Aa
            </span>
            Leesmodus
          </button>
          <span className="pill pill--ro">
            <i className="dot dot--ro" aria-hidden="true" />
            Read-only · je document blijft ongewijzigd
          </span>
        </div>
      </header>

      {!online && (
        <p className="offline-banner" role="status">
          Je bent offline. Je tekst, de analyse en je lijst werken gewoon op je toestel. Alleen
          bronnen zoeken op internet is tijdelijk gepauzeerd.
        </p>
      )}

      <main>
        <section className="intro">
          <h1>De juiste bron op de juiste plek.</h1>
          <p className="intro-lede">
            Zie waar een verwijzing hoort en kopieer wat je nodig hebt. Je eigen document wordt nooit
            aangepast.
          </p>
        </section>

        <ApaCheatSheet />

        <nav className="tabs" role="tablist" aria-label="Onderdelen van de tool">
          {TABS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`}
              tabIndex={tab === item.id ? 0 : -1}
              className={`tab${tab === item.id ? ' is-active' : ''}`}
              onClick={() => setTab(item.id)}
              onKeyDown={onTabKey}
            >
              <span className="tab-num" aria-hidden="true">
                {index + 1}
              </span>
              <span className="tab-body">
                <span className="tab-title">
                  {item.title}
                  {item.id === 'lijst' && entries.length > 0 ? ` (${entries.length})` : ''}
                </span>
                <span className="tab-sub">{item.sub}</span>
              </span>
            </button>
          ))}
        </nav>

        <div
          className="tab-panel"
          role="tabpanel"
          id="panel-analyse"
          aria-labelledby="tab-analyse"
          tabIndex={0}
          hidden={tab !== 'analyse'}
        >
          <Analyzer
            entries={entries}
            active={tab === 'analyse'}
            focus={focus}
            onAdd={addEntry}
            onText={setDocText}
            onFileName={setDocName}
          />
        </div>
        <div
          className="tab-panel"
          role="tabpanel"
          id="panel-voorbeelden"
          aria-labelledby="tab-voorbeelden"
          tabIndex={0}
          hidden={tab !== 'voorbeelden'}
        >
          <SourceExplorer onAdd={addEntry} prefill={prefill} />
        </div>
        <div
          className="tab-panel"
          role="tabpanel"
          id="panel-lijst"
          aria-labelledby="tab-lijst"
          tabIndex={0}
          hidden={tab !== 'lijst'}
        >
          <ReferenceList
            entries={entries}
            text={docText}
            fileName={docName}
            onRemove={removeEntry}
            onAddDemo={addDemo}
            onClear={clearList}
            onJump={(index) => {
              setTab('analyse');
              setFocus({ index, key: Date.now() });
            }}
            onPrefill={(author, year) => {
              setTab('voorbeelden');
              setPrefill({ author, year, key: Date.now() });
            }}
            onAdd={addEntry}
          />
        </div>
        <div
          className="tab-panel"
          role="tabpanel"
          id="panel-uitleg"
          aria-labelledby="tab-uitleg"
          tabIndex={0}
          hidden={tab !== 'uitleg'}
        >
          <Guide />
        </div>

        <Checklist />

        <footer className="footer">
          <p>
            BronWijzer is een hulpmiddel en geen officiële APA-publicatie. Volg altijd de richtlijnen
            van je opleiding.
          </p>
          <p>Read-only: je document wordt nooit aangepast.</p>
          <p>
            <button type="button" className="footer-link" onClick={() => setTab('uitleg')}>
              Uitleg en privacy
            </button>
            {' · '}
            <a
              className="footer-link"
              href="https://github.com/DrIamlegion/bronwijzer/issues"
              target="_blank"
              rel="noreferrer noopener"
            >
              Meld een fout
            </a>
          </p>
        </footer>
      </main>

      <div className="toast-wrap" aria-live="polite" role="status">
        {toast && (
          <div className="toast">
            <span className="toast-check" aria-hidden="true">
              ✓
            </span>
            <span>{toast.text}</span>
            {toast.list && (
              <button
                type="button"
                className="toast-link"
                onClick={() => {
                  setTab('lijst');
                  setToast(null);
                }}
              >
                Bekijk lijst
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
