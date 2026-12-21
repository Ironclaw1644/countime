import { PICKER_LIVE } from '@/lib/flags';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { PickButton } from '@/components/prisoners/PickButton';
import { pageMetadata } from '@/lib/seo';
import { STATE_NAME } from '@/lib/facilities';
import { CASE_LABEL, FILTERS, FILTER_KEYS, countPeople, listPrisons, readChoices } from '@/lib/prisoners';
import { pick } from './actions';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Get a name: write to someone in federal prison, send a book or commissary money',
  ogTitle: 'Get a name. Send them something.',
  description:
    'Press the button and get the name of one person in federal prison, with the address and commissary details to send a letter, a book or money. Free, no account.',
  path: '/prisoners',
});

const MESSAGES: Record<string, string> = {
  none: 'Nobody fits all of that. Try fewer filters.',
  slow_down: 'That’s a lot of names. Wait an hour, then try again.',
  adult: 'You have to be 18 or older to get a name.',
};
const field =
  'h-12 w-full rounded border border-rule-strong bg-paper-raised px-3 text-base text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

export default async function PrisonersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!PICKER_LIVE) notFound();
  const sp = await searchParams;
  const params = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => [v ?? []].flat().map((x) => [k, x] as [string, string])));
  const c = readChoices(params);
  const msg = MESSAGES[params.get('msg') ?? ''];
  const [prisons, total] = await Promise.all([listPrisons(), countPeople()]);
  const states = [...new Set(prisons.map((p) => p.state))].sort((a, b) => (STATE_NAME[a] ?? a).localeCompare(STATE_NAME[b] ?? b));

  return (
    <>
      <section className="band-night pb-12 pt-8 sm:pb-16 sm:pt-12">
        <Container width="wide">
          <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Get a name', path: '/prisoners' }]} />
          <form action={pick} className="mt-7 grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <div>
              <h1 className="text-3xl text-ink sm:text-4xl">Get a name. Send them something.</h1>
              <p className="mt-4 max-w-prose text-lg leading-relaxed text-ink-soft">
                Press the button and we&rsquo;ll give you one person in federal prison, picked at random from{' '}
                {total.toLocaleString('en-US')} people. Write them a letter, ship a book or put money on their books.
              </p>
              <label className="mt-7 flex min-h-11 items-center gap-3 text-base text-ink">
                <input type="checkbox" name="adult" required className="h-5 w-5 accent-[rgb(var(--accent))]" />
                I&rsquo;m 18 or older
              </label>
              {msg && <p role="alert" className="mt-3 text-base text-accent">{msg}</p>}
              <PickButton label="Give me a name" className="mt-4 w-full sm:w-auto sm:!px-10" />
            </div>

            <div>
              <h2 className="text-xl text-ink">Narrow it down if you want</h2>
              <fieldset className="mt-5">
                <legend className="text-base text-ink">Leave out people whose case involves:</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(CASE_LABEL).filter(([k]) => k !== 'other').map(([k, l]) => (
                    <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded border border-rule-strong px-3.5 text-base text-ink has-[:checked]:border-accent has-[:checked]:text-accent">
                      <input type="checkbox" name="skip" value={k} defaultChecked={c.skip.includes(k as keyof typeof CASE_LABEL)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
                      {l}
                    </label>
                  ))}
                </div>
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">
                  We don&rsquo;t know everyone&rsquo;s case. If you check any of these, we also leave out everyone whose
                  case we don&rsquo;t know.
                </p>
              </fieldset>
              <div className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                <div>
                  <label htmlFor="state" className="mb-1.5 block text-sm text-ink-soft">Prison location</label>
                  <select id="state" name="state" defaultValue={c.state} className={field}>
                    <option value="">Any state</option>
                    {states.map((s) => <option key={s} value={s}>{STATE_NAME[s] ?? s}</option>)}
                  </select>
                </div>
                {FILTER_KEYS.map((k) => (
                  <div key={k}>
                    <label htmlFor={k} className="mb-1.5 block text-sm text-ink-soft">{FILTERS[k].label}</label>
                    <select id={k} name={k} defaultValue={c[k]} className={field}>
                      <option value="">Any</option>
                      {Object.entries(FILTERS[k].options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <PickButton label="Give me a name" className="mt-6 w-full lg:hidden" />
            </div>
          </form>
        </Container>
      </section>

      <Container className="max-w-prose space-y-3 py-10 text-base leading-relaxed text-ink-soft sm:py-14">
        <p>
          The names come from public federal records. Nobody here signed up, and we haven&rsquo;t checked anyone&rsquo;s
          case. Look someone up yourself before you share anything personal.
        </p>
        <p>Countime never handles the money. You pay Western Union or MoneyGram directly.</p>
        <p>
          Are you or someone in your family on here?{' '}
          <Link href="/prisoners/take-down" className="text-accent underline underline-offset-4">Take a name down</Link>.
        </p>
      </Container>
    </>
  );
}
