import { useMemo, useState } from 'react';
import { localInsights } from '../lib/ai';
import type { Analysis } from '../lib/analyze';

type Props = {
  analysis: Analysis;
};

/** Slimme schrijfhulp die volledig in de browser werkt, zonder sleutel of internet. */
export function AiPanel({ analysis }: Props) {
  const [open, setOpen] = useState(false);

  const hasText = analysis.stats.sentences > 0;
  const text = useMemo(
    () =>
      analysis.paragraphs
        .flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text))
        .join(' '),
    [analysis],
  );
  const insights = useMemo(() => localInsights(analysis, text), [analysis, text]);

  return (
    <div className="ai-box">
      <button
        type="button"
        className="btn btn--ai btn--sm"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3l1.9 4.9L19 9.8l-5.1 1.9L12 17l-1.9-5.3L5 9.8l5.1-1.9L12 3Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
        Verbeter analyse
      </button>

      {open && (
        <div className="ai-panel">
          <p className="ai-intro">
            Deze hulp werkt meteen, in je eigen browser. Je hebt geen sleutel en geen account nodig.
            Je tekst blijft op je computer.
          </p>

          {!hasText && <p className="mini-hint">Plak eerst tekst om de hulp te gebruiken.</p>}

          {hasText && (
            <div className="ai-insights">
              <p className="ai-reply-title">Slimme schrijfhulp zonder sleutel</p>
              {insights.map((insight) => (
                <div className="ai-insight" key={insight.title}>
                  <h4>{insight.title}</h4>
                  <p>{insight.body}</p>
                  {insight.items && (
                    <ul>
                      {insight.items.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {insight.example && <p className="ai-example">{insight.example}</p>}
                </div>
              ))}
              <p className="mini-hint">
                Wil je een parafrase laten voorstellen? Gebruik op een kaart de knop ‘Kopieer prompt
                voor je eigen AI-chat’ en plak die in ChatGPT, Copilot of Gemini.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
