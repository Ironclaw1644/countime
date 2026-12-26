'use client';

import { useState } from 'react';

/** One thing to type, with a button that copies exactly that. */
export function CopyValue({ label, value, text = 'Copy' }: { label: string; value: string; text?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState('ok');
        } catch {
          setState('fail');
        }
        setTimeout(() => setState('idle'), 2000);
      }}
      className="min-h-11 shrink-0 rounded border border-rule-strong px-3.5 text-sm font-medium text-ink hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'fail' ? 'Select it' : text}</span>
    </button>
  );
}
