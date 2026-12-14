import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { pageMetadata } from '@/lib/seo';
import { STATE_NAME } from '@/lib/facilities';
import {
  DISTRICT_LABEL,
  FILTERS,
  PAGE_SIZE,
  fullName,
  listPrisons,
  releaseText,
  searchInmates,
  sentenceText,
  type FilterKey,
} from '@/lib/inmates';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Find someone in federal prison and write, send a book or add commissary money',
  ogTitle: 'Find someone inside. Send them something.',
  description:
    'Look up people in federal prison by name or prison. Get the exact mailing address, commissary details and book rules for each person. Free, no account.',
  path: '/inmates',
});

type Search = Record<string, string | string[] | undefined>;
const KEYS = Object.keys(FILTERS) as FilterKey[];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

const field =
  'h-12 w-full rounded border border-rule-strong bg-paper-raised px-3 text-base text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

export default async function InmatesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const name = one(sp.name).slice(0, 80);
  const prison = one(sp.prison);
  const from = one(sp.from);
  const state = one(sp.state);
  const picked = Object.fromEntries(KEYS.map((k) => [k, one(sp[k])])) as Record<FilterKey, string>;
  const page = Math.min(Math.max(parseInt(one(sp.page), 10) || 1, 1), 5000);

  const prisons = await listPrisons();
  const { rows, total } = await searchInmates({ name, prison, from, state, page, ...picked }, prisons);
  const states = [...new Set(prisons.map((p) => p.state))].sort((a, b) => (STATE_NAME[a] ?? a).localeCompare(STATE_NAME[b] ?? b));
  const byCode = new Map(prisons.map((p) => [p.code, p]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const extra = KEYS.filter((k) => picked[k]).length + (from ? 1 : 0);
  const filtered = Boolean(name || prison || state || extra);
  const href = (n: number) => {
    const u = new URLSearchParams();
    if (name) u.set('name', name);
    if (prison) u.set('prison', prison);
    if (from) u.set('from', from);
    if (state) u.set('state', state);
    for (const k of KEYS) if (picked[k]) u.set(k, picked[k]);
    if (n > 1) u.set('page', String(n));
    const s = u.toString();
    return s ? `/inmates?${s}` : '/inmates';
  };

  return (
    <>
      <section className="band-night pb-10 pt-8 sm:pb-14 sm:pt-12">
        <Container width="wide">
          <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Find someone', path: '/inmates' }]} />
          <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-end">
            <div>
              <h1 className="text-3xl text-ink sm:text-4xl">Find someone inside. Send them something.</h1>
              <p className="mt-4 max-w-prose text-lg leading-relaxed text-ink-soft">
                Write a letter, ship a book or put money on their books. Every page has the address and account
                details ready to copy.
              </p>
            </div>
            <form action="/inmates" className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="name" className="mb-1.5 block text-sm text-ink-soft">Name or register number</label>
                <input id="name" name="name" defaultValue={name} autoComplete="off" className={field} />
              </div>
              <div>
                <label htmlFor="prison" className="mb-1.5 block text-sm text-ink-soft">Prison</label>
                <select id="prison" name="prison" defaultValue={prison} className={field}>
                  <option value="">Any prison</option>
                  {prisons.map((p) => (
                    <option key={p.code} value={p.code}>{`${p.name}, ${p.state}`}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="state" className="mb-1.5 block text-sm text-ink-soft">Prison location</label>
                <select id="state" name="state" defaultValue={state} className={field}>
                  <option value="">Any state</option>
                  {states.map((s) => (
                    <option key={s} value={s}>{STATE_NAME[s] ?? s}</option>
                  ))}
                </select>
              </div>
              <details className="sm:col-span-2" open={extra > 0}>
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-accent underline underline-offset-4">
                  More filters{extra ? ` (${extra} on)` : ''}
                </summary>
                <div className="mt-2 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  {KEYS.map((k) => (
                    <div key={k}>
                      <label htmlFor={k} className="mb-1.5 block text-sm text-ink-soft">{FILTERS[k].label}</label>
                      <select id={k} name={k} defaultValue={picked[k]} className={field}>
                        <option value="">Any</option>
                        {Object.entries(FILTERS[k].options).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <div>
                    <label htmlFor="from" className="mb-1.5 block text-sm text-ink-soft">Sentenced in</label>
                    <select id="from" name="from" defaultValue={from} className={field}>
                      <option value="">Anywhere listed</option>
                      {Object.entries(DISTRICT_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </details>
              <Button type="submit" size="lg" className="sm:col-span-2">Search</Button>
            </form>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-14" aria-labelledby="results">
        <Container width="wide">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule-strong pb-4">
            <h2 id="results" className="text-2xl text-ink">
              {total.toLocaleString('en-US')} {total === 1 ? 'person' : 'people'}
              {filtered ? ' found' : ' listed so far'}
            </h2>
            {filtered && (
              <Link href="/inmates" className="text-sm text-accent underline underline-offset-4">Clear search</Link>
            )}
          </div>

          {rows.length === 0 ? (
            <p className="max-w-prose py-12 text-lg leading-relaxed text-ink-soft">
              Nobody on this list matches. We started with people sentenced in New England and Puerto Rico, so most
              people in federal prison aren&rsquo;t here yet. The{' '}
              <a href="https://www.bop.gov/inmateloc/" target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
                Bureau of Prisons locator
              </a>{' '}
              has everyone.
            </p>
          ) : (
            <ul className="grid sm:grid-cols-2 sm:gap-x-10 xl:grid-cols-3">
              {rows.map((i) => {
                const p = byCode.get(i.facility_code);
                return (
                  <li key={i.reg} className="border-b border-rule">
                    <Link href={`/inmates/${i.reg}`} prefetch={false} className="group flex min-h-[5.5rem] items-center justify-between gap-4 py-4">
                      <span className="min-w-0">
                        <span className="block font-display text-xl leading-tight text-ink transition-colors group-hover:text-accent">
                          {fullName(i)}
                        </span>
                        <span className="mt-1 block text-sm text-ink-muted">
                          {i.age ? `${i.age} · ` : ''}
                          {p ? `${p.name}, ${p.state}${p.security ? ` · ${p.security}` : ''}` : ''}
                        </span>
                        <span className="block text-sm text-ink-muted">{sentenceText(i.sentence_months) ? `Sentence: ${sentenceText(i.sentence_months)} · ` : ''}Out: {releaseText(i)}</span>
                      </span>
                      <span className="shrink-0 rounded border border-rule-strong px-3 py-2 text-sm font-medium text-ink transition-colors group-hover:border-accent group-hover:text-accent">
                        Send
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4">
              {page > 1 ? <ButtonLink href={href(page - 1)} variant="outline">Back</ButtonLink> : <span />}
              <span className="text-sm text-ink-muted">Page {page} of {pages}</span>
              {page < pages ? <ButtonLink href={href(page + 1)} variant="outline">Next</ButtonLink> : <span />}
            </nav>
          )}

          <div className="mt-14 max-w-prose space-y-3 border-t border-rule pt-6 text-sm leading-relaxed text-ink-muted">
            <p>
              <strong className="text-ink">We haven&rsquo;t checked anyone&rsquo;s case.</strong> This list comes from
              public federal records, and types of charge are sorted automatically, so some will be wrong. Being on it isn&rsquo;t a recommendation, and the people here didn&rsquo;t sign up.
              Look someone up yourself before you send anything or share personal details.
            </p>
            <p>
              Countime never handles the money. If this is you or someone in your family, open the page and use
              &ldquo;Take this page down.&rdquo;
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
