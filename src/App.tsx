import { useEffect, useRef, useState } from 'react';
import { plainText } from './lib/apa';
import type { ListEntry, Run } from './lib/types';
import { Analyzer } from './components/Analyzer';
import { SourceExplorer } from './components/SourceExplorer';
import { ReferenceList } from './components/ReferenceList';
import { demoEntries } from './lib/demo';
import { Checklist } from './components/Checklist';

const TABS = [
  { id: 'analyse', title: 'Tekst analyseren', sub: 'Plak of upload je document' },
  { id: 'voorbeelden', title: 'Snelle voorbeelden', sub: 'Kies een brontype en vul in' },
  { id: 'lijst', title: 'Literatuurlijst', sub: 'Eén overzicht van je hele lijst' },
] as const;

type TabId = (typeof TABS)[number]['id'];

type Toast = { text: string; list?: boolean };

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}`;
}

export default function App() {
  const [tab, setTab] = useState<TabId>('analyse');
  const [entries, setEntries] = useState<ListEntry[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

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
        <span className="pill pill--ro">
          <i className="dot dot--ro" aria-hidden="true" />
          Read-only · je document blijft ongewijzigd
        </span>
      </header>

      <main>
        <section className="intro">
          <h1>De juiste bron op de juiste plek.</h1>
          <p className="intro-lede">
            Zie waar een verwijzing hoort en kopieer wat je nodig hebt. Je eigen document wordt nooit
            aangepast.
          </p>
        </section>

        <nav className="tabs" aria-label="Onderdelen van de tool">
          {TABS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`tab${tab === item.id ? ' is-active' : ''}`}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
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

        <div className="tab-panel" hidden={tab !== 'analyse'}>
          <Analyzer entries={entries} active={tab === 'analyse'} onAdd={addEntry} />
        </div>
        <div className="tab-panel" hidden={tab !== 'voorbeelden'}>
          <SourceExplorer onAdd={addEntry} />
        </div>
        <div className="tab-panel" hidden={tab !== 'lijst'}>
          <ReferenceList
            entries={entries}
            onRemove={removeEntry}
            onAddDemo={addDemo}
            onClear={clearList}
          />
        </div>

        <Checklist />

        <footer className="footer">
          <p>
            BronWijzer is een hulpmiddel en geen officiële APA-publicatie. Volg altijd de richtlijnen
            van je opleiding.
          </p>
          <p>Read-only: je document wordt nooit aangepast.</p>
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
