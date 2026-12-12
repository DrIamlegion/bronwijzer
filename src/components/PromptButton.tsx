import { useState } from 'react';
import { paraphrasePrompt } from '../lib/ai';
import { copyRich } from './CopyButton';

type Props = {
  /** De zin uit het verslag waar de student hulp bij wil. */
  sentence: string;
};

/**
 * Kopieert een kant-en-klare prompt. De student plakt die in de AI-chat die
 * hij al gebruikt. De app stuurt zelf niets en heeft geen sleutel nodig.
 */
export function PromptButton({ sentence }: Props) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="prompt-copy">
      <button
        type="button"
        className={`btn btn--quiet btn--xs prompt-copy-btn${copied ? ' is-copied' : ''}`}
        onClick={() => {
          void copyRich(paraphrasePrompt(sentence));
          setCopied(true);
          window.setTimeout(() => setCopied(false), 4000);
        }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <rect
            x="9"
            y="9"
            width="11"
            height="11"
            rx="2.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
        Kopieer prompt voor je eigen AI-chat
      </button>
      {copied && (
        <p className="prompt-copy-note" role="status">
          Gekopieerd! Plak dit in ChatGPT, Copilot of Gemini.
        </p>
      )}
    </div>
  );
}
