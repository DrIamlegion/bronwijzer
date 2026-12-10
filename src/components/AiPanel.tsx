import { useMemo, useState } from 'react';
import { askAi, clearAi, loadAi, localInsights, providerLabel, saveAi } from '../lib/ai';
import type { AiProvider, AiSettings } from '../lib/ai';
import type { Analysis } from '../lib/analyze';

type Props = {
  analysis: Analysis;
};

export function AiPanel({ analysis }: Props) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AiSettings | null>(() => loadAi());
  const [provider, setProvider] = useState<AiProvider>(() => loadAi()?.provider ?? 'gemini');
  const [keyValue, setKeyValue] = useState(() => loadAi()?.key ?? '');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');

  const hasText = analysis.stats.sentences > 0;
  const text = useMemo(
    () =>
      analysis.paragraphs
        .flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text))
        .join(' '),
    [analysis],
  );
  const insights = useMemo(() => localInsights(analysis, text), [analysis, text]);

  function store() {
    if (!keyValue.trim()) {
      clearAi();
      setSettings(null);
      setNotice('Sleutel verwijderd. De slimme analyse blijft werken.');
      return;
    }
    const next: AiSettings = { provider, key: keyValue.trim() };
    saveAi(next);
    setSettings(next);
    setNotice(`Sleutel opgeslagen in deze browser voor ${providerLabel(provider)}.`);
    setError('');
    setReply('');
  }

  function remove() {
    clearAi();
    setSettings(null);
    setKeyValue('');
    setNotice('Sleutel verwijderd. De slimme analyse blijft werken.');
    setError('');
    setReply('');
  }

  async function call() {
    if (!settings) return;
    setBusy(true);
    setError('');
    setReply('');
    try {
      setReply(await askAi(settings, analysis));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'De AI gaf geen antwoord.');
    } finally {
      setBusy(false);
    }
  }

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
        Verbeter analyse met AI
      </button>

      {open && (
        <div className="ai-panel">
          <p className="ai-intro">
            De slimme analyse hieronder werkt altijd en meteen. Met een eigen sleutel vraag je een
            AI-model om extra verbeterpunten.
          </p>

          <div className="ai-key">
            <p className="ai-key-title">Eigen AI-sleutel (optioneel)</p>
            <div className="ai-key-row">
              <label className="field ai-key-provider">
                <span className="field-label">Provider</span>
                <select
                  value={provider}
                  onChange={(event) => setProvider(event.target.value as AiProvider)}
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
              </label>
              <label className="field ai-key-field">
                <span className="field-label">API-sleutel</span>
                <input
                  type="password"
                  value={keyValue}
                  onChange={(event) => setKeyValue(event.target.value)}
                  placeholder="Plak hier je sleutel"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <div className="ai-key-actions">
                <button type="button" className="btn btn--ghost btn--xs" onClick={store}>
                  Opslaan
                </button>
                {settings && (
                  <button type="button" className="btn btn--quiet btn--xs" onClick={remove}>
                    Verwijderen
                  </button>
                )}
              </div>
            </div>
            <p className="mini-hint">
              De sleutel blijft in deze browser. Alleen als je op ‘Vraag AI om verbeterpunten’
              klikt, gaat de tekst naar {providerLabel(provider)}. Zonder sleutel gebeurt er niets
              met je tekst.
            </p>
            {notice && <p className="ai-notice">{notice}</p>}
            {settings ? (
              <p className="ai-status">
                Sleutel actief voor {providerLabel(settings.provider)}.
                <button
                  type="button"
                  className="btn btn--primary btn--xs ai-run"
                  onClick={call}
                  disabled={busy || !hasText}
                >
                  {busy ? 'AI denkt na…' : 'Vraag AI om verbeterpunten'}
                </button>
              </p>
            ) : (
              <p className="ai-status ai-status--soft">
                Nog geen sleutel. De analyse hieronder gebruikt alleen je eigen browser.
              </p>
            )}
            {!hasText && <p className="mini-hint">Plak eerst tekst om de analyse te gebruiken.</p>}
          </div>

          {error && <p className="alert">{error}</p>}
          {reply && (
            <div className="ai-reply">
              <p className="ai-reply-title">Advies van de AI</p>
              <p className="ai-reply-text">{reply}</p>
            </div>
          )}

          {hasText && (
            <div className="ai-insights">
              <p className="ai-reply-title">Slimme analyse zonder sleutel</p>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
