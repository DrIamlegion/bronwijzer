import { useState } from 'react';

type Item = { id: string; question: string; help: string };

const ITEMS: Item[] = [
  {
    id: 'koppel',
    question: 'Staat elke in-tekstverwijzing ook in de literatuurlijst?',
    help: 'Elke bron die je in de tekst noemt, hoort precies één keer in de lijst. En andersom.',
  },
  {
    id: 'alfabet',
    question: 'Is de lijst alfabetisch op achternaam van de eerste auteur?',
    help: 'Sorteer op het tussenvoegsel: De Vries staat onder de D, Van der Linden onder de V.',
  },
  {
    id: 'citaten',
    question: 'Hebben letterlijke citaten aanhalingstekens én een paginanummer?',
    help: 'Bij audio en video gebruik je een tijdstempel in plaats van een paginanummer.',
  },
  {
    id: 'zonder-datum',
    question: 'Hebben bronnen zonder datum (z.d.) gekregen?',
    help: 'Vermeld bij een veranderlijke webpagina ook de raadpleegdatum.',
  },
  {
    id: 'cursief',
    question: 'Zijn titels van boeken, rapporten en webpagina’s cursief?',
    help: 'Titels van artikelen, hoofdstukken en afleveringen blijven rechtop staan.',
  },
  {
    id: 'ampersand',
    question: 'Gebruik je & in de lijst en ‘en’ in de lopende tekst?',
    help: 'In de lijst: De Vries, J., & Jansen, P. (2024). In de tekst: De Vries en Jansen (2024).',
  },
];

export function Checklist() {
  const [checked, setChecked] = useState<string[]>([]);
  const total = ITEMS.length;
  const done = checked.length;

  function toggle(id: string) {
    setChecked((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <section className="panel checklist">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Laatste controle</p>
          <h2>Controle-checklist</h2>
        </div>
        <span className="pill">
          {done} van {total} afgevinkt
        </span>
      </div>
      <p className="lede">
        Deze lijst hoort bij je eigen document. Vink af wat je zelf hebt gecontroleerd.
      </p>
      <div
        className="progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Voortgang controle"
      >
        <span style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <ul className="check-list">
        {ITEMS.map((item) => {
          const isDone = checked.includes(item.id);
          return (
            <li key={item.id}>
              <label className={`check-item${isDone ? ' is-done' : ''}`}>
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => toggle(item.id)}
                />
                <span className="check-box" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24">
                    <path
                      d="M20 6 9 17l-5-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="check-text">
                  <span className="check-question">{item.question}</span>
                  <span className="check-help">{item.help}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
