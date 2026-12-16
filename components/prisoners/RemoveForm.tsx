'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';

const input =
  'w-full rounded border border-rule-strong bg-paper-raised px-3 py-2.5 text-base text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

/** On someone's page the id is known. On the standalone page they type the register number. */
export function RemoveForm({ id }: { id?: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'hidden' | 'queued' | 'error'>('idle');

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setState('sending');
    try {
      const res = await fetch('/api/take-down', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          reg: d.get('reg'),
          relationship: d.get('relationship'),
          email: d.get('email'),
          note: d.get('note'),
          company: d.get('company'),
        }),
      });
      const j = (await res.json()) as { ok?: boolean; hidden?: boolean };
      if (!res.ok || !j.ok) throw new Error();
      setState(j.hidden ? 'hidden' : 'queued');
    } catch {
      setState('error');
    }
  }

  if (state === 'hidden') return <p role="status" className="text-lg text-ink">Done. The name is off the list.</p>;
  if (state === 'queued')
    return <p role="status" className="text-lg text-ink">We got your request and will review it by hand.</p>;

  return (
    <form onSubmit={onSubmit} className="grid max-w-xl gap-4">
      {!id && (
        <div>
          <label htmlFor="reg" className="mb-1.5 block text-sm text-ink-soft">Register number</label>
          <input id="reg" name="reg" required inputMode="numeric" pattern="\d{5}-?\d{3}" title="8 digits, like 12345-678" autoComplete="off" className={input} />
        </div>
      )}
      <div>
        <label htmlFor="relationship" className="mb-1.5 block text-sm text-ink-soft">Who are you?</label>
        <select id="relationship" name="relationship" className={input} defaultValue="family">
          <option value="self">This is me</option>
          <option value="family">Family or friend</option>
          <option value="attorney">Their lawyer</option>
          <option value="victim">I was harmed by this person</option>
          <option value="other">Someone else</option>
        </select>
      </div>
      <div>
        <label htmlFor="remove-email" className="mb-1.5 block text-sm text-ink-soft">Email (optional)</label>
        <input id="remove-email" name="email" type="email" autoComplete="email" className={input} />
      </div>
      <div>
        <label htmlFor="note" className="mb-1.5 block text-sm text-ink-soft">Anything we should know (optional)</label>
        <textarea id="note" name="note" rows={3} maxLength={2000} className={input} />
      </div>
      <div className="hidden" aria-hidden>
        <input name="company" tabIndex={-1} autoComplete="off" />
      </div>
      {state === 'error' && <p role="alert" className="text-sm text-state-warn">That didn&rsquo;t go through. Please try again.</p>}
      <Button type="submit" variant="outline" size="lg" disabled={state === 'sending'}>
        {state === 'sending' ? 'Taking it down…' : 'Take it down'}
      </Button>
    </form>
  );
}
