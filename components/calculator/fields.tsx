'use client';

import { useState } from 'react';
import { MONTHS_MAX, YEARS_MAX } from '@/lib/fsa/calc';
import { cn } from '@/lib/cn';

/** Sentences under the current law start with offenses from November 1, 1987. */
export const FIRST_YEAR = 1987;
export const LAST_YEAR = 2060;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: string) => n.padStart(2, '0');
const daysIn = (y: string, m: string) => (m ? new Date(Date.UTC(Number(y) || 2024, Number(m), 0)).getUTCDate() : 31);

/**
 * A date as three dropdowns. The browser's own date box makes people scroll a
 * wheel back one month at a time on some phones, and refuses dates silently.
 * With `onChange` the parent only ever hears a whole date, or '' when cleared.
 */
export function DateField({
  label,
  value,
  onChange,
  firstYear = FIRST_YEAR,
  optional = false,
}: {
  /** What the date is, for screen readers: "Sentencing date" */
  label: string;
  value: string;
  onChange: (iso: string) => void;
  firstYear?: number;
  optional?: boolean;
}) {
  // Holds a half-picked date; once complete, `value` is the truth.
  const [draft, setDraft] = useState({ y: '', m: '', d: '' });
  const [vy, vm, vd] = value ? value.split('-') : [draft.y, draft.m, draft.d];
  const cur = { y: vy, m: vm, d: vd };

  const pick = (patch: Partial<typeof cur>) => {
    const next = { ...cur, ...patch };
    if (next.d && Number(next.d) > daysIn(next.y, next.m)) next.d = String(daysIn(next.y, next.m));
    setDraft(next);
    if (next.y && next.m && next.d) onChange(`${next.y}-${pad(next.m)}-${pad(next.d)}`);
    else if (value) onChange('');
  };

  const from = Math.min(firstYear, Number(cur.y) || firstYear);
  const years = Array.from({ length: LAST_YEAR - from + 1 }, (_, i) => String(from + i));
  const cls = 'input text-base';
  return (
    <span className="grid grid-cols-[1fr_0.8fr_1fr] gap-2" role="group" aria-label={label}>
      <select className={cls} aria-label={`${label}: month`} value={cur.m} onChange={(e) => pick({ m: e.target.value })}>
        {(optional || !cur.m) && <option value="">Month</option>}
        {MONTHS.map((m, i) => (
          <option key={m} value={pad(String(i + 1))}>
            {m}
          </option>
        ))}
      </select>
      <select className={cls} aria-label={`${label}: day`} value={cur.d} onChange={(e) => pick({ d: e.target.value })}>
        {(optional || !cur.d) && <option value="">Day</option>}
        {Array.from({ length: daysIn(cur.y, cur.m) }, (_, i) => (
          <option key={i} value={pad(String(i + 1))}>
            {i + 1}
          </option>
        ))}
      </select>
      <select className={cls} aria-label={`${label}: year`} value={cur.y} onChange={(e) => pick({ y: e.target.value })}>
        {(optional || !cur.y) && <option value="">Year</option>}
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </span>
  );
}

/** A whole-number box that can be emptied while typing, with its unit inside: [ 5  years ]. */
export function UnitField({
  unit,
  label,
  value,
  max,
  optional = false,
  onChange,
}: {
  unit: string;
  label: string;
  value: number;
  max: number;
  optional?: boolean;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const shown = Number(text || 0) === value ? text : String(value);
  return (
    <label className="block">
      <span className="relative block">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={shown}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
            const n = Math.min(max, Number(digits || 0));
            setText(digits === '' ? '' : String(n));
            onChange(n);
          }}
          onFocus={(e) => e.target.select()}
          onBlur={() => setText(String(value))}
          className={cn('input tabular text-lg', unit.length > 4 ? 'pr-[4.25rem]' : 'pr-12')}
          aria-label={`${label}: ${unit}`}
        />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-muted">
          {unit}
        </span>
      </span>
      {optional && <span className="mt-1 block text-2xs text-ink-faint">optional</span>}
    </label>
  );
}

/**
 * Years and months for one length of time. Federal judgments are written in
 * months ("120 months"), so either box can hold the whole thing: 12 or more
 * months means the years box isn't in use, and the other way round.
 */
export function lengthPatch(years: number, months: number, change: { years?: number; months?: number }) {
  if (change.months !== undefined) return { years: change.months > 11 ? 0 : years, months: change.months };
  return { years: change.years ?? years, months: (change.years ?? 0) > 0 && months > 11 ? 0 : months };
}

export { MONTHS_MAX, YEARS_MAX };
