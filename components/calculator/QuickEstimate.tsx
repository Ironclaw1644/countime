'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DateField, lengthPatch, MONTHS_MAX, UnitField, YEARS_MAX } from './fields';
import { calculate, DEFAULT_INPUT, toSearchParams, type CalcInput } from '@/lib/fsa/calc';

const fmt = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/**
 * The home page's "when?" card: the sentence, the sentencing date and time
 * locked up before it; two dates out; one link into the full calculator
 * carrying the same numbers.
 */
export function QuickEstimate() {
  const [input, setInput] = useState<CalcInput>(DEFAULT_INPUT);
  const r = useMemo(() => calculate(input), [input]);
  const set = (p: Partial<CalcInput>) => setInput((i) => ({ ...i, ...p }));
  const prior = (change: { years?: number; months?: number }) => {
    const n = lengthPatch(input.priorYears, input.priorMonths, change);
    set({ priorYears: n.years, priorMonths: n.months });
  };
  const hasPre = r.earliestPrerelease < r.projectedRelease;

  return (
    <div className="border border-rule bg-paper-raised/70 p-6 shadow-lift backdrop-blur sm:p-8">
      <div className="flex items-center justify-between">
        <p className="eyebrow !text-accent">Quick estimate</p>
        <span className="text-2xs uppercase tracking-wider text-ink-faint">First Step Act</span>
      </div>
      <div className="mt-5 space-y-4">
        <div>
          <span className="text-sm font-semibold text-ink">How much time did you get?</span>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <UnitField label="Sentence" unit="years" value={input.years} max={YEARS_MAX} onChange={(v) => set(lengthPatch(input.years, input.months, { years: v }))} />
            <UnitField label="Sentence" unit="months" value={input.months} max={MONTHS_MAX} onChange={(v) => set(lengthPatch(input.years, input.months, { months: v }))} />
          </div>
        </div>
        <div>
          <span className="text-sm font-semibold text-ink">When were you sentenced?</span>
          <div className="mt-1.5">
            <DateField label="Sentencing date" value={input.sentenced} onChange={(v) => v && set({ sentenced: v })} />
          </div>
        </div>
        <div>
          <span className="text-sm font-semibold text-ink">Locked up before sentencing?</span>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <UnitField label="Time before sentencing" unit="years" value={input.priorYears} max={YEARS_MAX} onChange={(v) => prior({ years: v })} />
            <UnitField label="Time before sentencing" unit="months" value={input.priorMonths} max={MONTHS_MAX} onChange={(v) => prior({ months: v })} />
          </div>
        </div>
      </div>

      <dl className="mt-6 space-y-4 border-t border-rule pt-5">
        {hasPre && (
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-ink-soft">Home confinement / RRC from</dt>
            <dd className="numeral text-xl text-accent">{fmt(r.earliestPrerelease)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-sm text-ink-soft">{r.ftc.appliedToSupervisedRelease > 0 ? 'Supervised release' : 'Release'}</dt>
          <dd className="numeral text-xl text-ink">{fmt(r.projectedRelease)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-sm text-ink-muted">Full term</dt>
          <dd className="tabular text-base text-ink-faint line-through decoration-1">{fmt(r.fullTerm)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-ink-muted">
        Assumes you were in custody at sentencing, low risk, supervised release, and credits from the day your
        sentence starts (the Sept. 30, 2026 rule). An estimate. BOP computes the official date.
      </p>
      <Link
        href={`/calculator?${toSearchParams(input).toString()}`}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-accent hover:text-accent-on"
      >
        See the full timeline <span aria-hidden>→</span>
      </Link>
    </div>
  );
}
