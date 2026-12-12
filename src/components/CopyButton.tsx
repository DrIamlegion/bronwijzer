import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Run } from '../lib/types';

function fallbackCopy(text: string) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  document.body.removeChild(area);
}

/** Kopieert platte tekst en, als dat kan, ook opgemaakte HTML. */
export async function copyRich(text: string, html?: string) {
  if (html && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return;
    } catch {
      // Val terug op platte tekst.
    }
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    fallbackCopy(text);
  }
}

function useCopiedFlag() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function markCopied() {
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  return { copied, markCopied };
}

type CopyButtonProps = {
  text: string;
  html?: string;
  label?: string;
  copiedLabel?: string;
  quiet?: boolean;
};

export function CopyButton({
  text,
  html,
  label = 'Kopieer',
  copiedLabel = 'Gekopieerd!',
  quiet = false,
}: CopyButtonProps) {
  const { copied, markCopied } = useCopiedFlag();

  return (
    <>
      <button
        type="button"
        className={`copy-btn${quiet ? ' copy-btn--quiet' : ''}${copied ? ' is-copied' : ''}`}
        onClick={() => {
          void copyRich(text, html);
          markCopied();
        }}
      >
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M20 6 9 17l-5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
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
      )}
        <span>{copied ? copiedLabel : label}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? `${label} gekopieerd` : ''}
      </span>
    </>
  );
}

type CopyBlockProps = {
  label: string;
  text: string;
  html?: string;
  className?: string;
  children?: ReactNode;
};

/** Een volledig voorbeeldvak dat je met één klik kopieert. */
export function CopyBlock({ label, text, html, className = '', children }: CopyBlockProps) {
  const { copied, markCopied } = useCopiedFlag();

  return (
    <>
      <button
        type="button"
        className={`copyblock copyblock--click${className ? ` ${className}` : ''}${
          copied ? ' is-copied' : ''
        }`}
        onClick={() => {
          void copyRich(text, html);
          markCopied();
        }}
        title="Klik om te kopiëren"
      >
        <span className="copyblock-head">
          <span className="copyblock-label">{label}</span>
          <span className="copyblock-hint">{copied ? 'Gekopieerd ✓' : 'Kopieer'}</span>
        </span>
        <span className="copyblock-text">{children ?? text}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? `${label} gekopieerd` : ''}
      </span>
    </>
  );
}

export function RefText({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((run, index) =>
        run.italic ? <em key={index}>{run.text}</em> : <span key={index}>{run.text}</span>,
      )}
    </>
  );
}
