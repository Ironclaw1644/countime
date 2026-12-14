'use client';

import { useState } from 'react';

/** A block of text to copy exactly. Stays selectable if the clipboard is blocked. */
export function CopyBlock({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  return (
    <div className="rounded border border-rule-strong bg-paper-raised p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink-muted">{label}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setState('ok');
            } catch {
              setState('fail');
            }
            setTimeout(() => setState('idle'), 2500);
          }}
          className="min-h-11 rounded border border-rule-strong px-4 text-sm font-medium text-ink hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'fail' ? 'Select and copy' : 'Copy'}</span>
        </button>
      </div>
      <pre className="mt-2 select-all whitespace-pre-wrap break-words font-sans text-base leading-relaxed text-ink">{text}</pre>
    </div>
  );
}
