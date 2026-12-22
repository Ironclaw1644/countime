import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { Chip } from '@/components/ui/Chip';
import { MapSection } from '@/components/map/MapSection';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import {
  getAllFacilities,
  isClosed,
  isHoldingFacility,
  STATE_NAME,
  STATUS_LABEL,
  TYPE_LABEL,
} from '@/lib/facilities';
import { JsonLd, pageMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { getAllPrisons, SECURITY_WORD, WHO } from '@/lib/prisons';

export const metadata = pageMetadata({
  title: 'Federal prisons by state: every location, inmate mail address & phone',
  ogTitle: 'Every federal prison, by state',
  description:
    'Every federal prison by state, from high security to camps. Inmate mailing address, phone number and security level for each one, plus a map of prison camps and medical centers.',
  path: '/facilities',
});

const STATUS_TONE = { CLOSED: 'closed', CLOSING: 'warn', CONVERTING: 'warn', OPEN: 'neutral' } as const;

interface Row {
  id: string;
  name: string;
  state: string;
  detail: string;
  chip?: 'closed' | 'warn' | 'neutral';
  chipLabel?: string;
}

export default function FacilitiesPage() {
  const camps = getAllFacilities();
  const prisons = getAllPrisons();
  const all: Row[] = [
    ...prisons.map((p) => ({
      id: p.id,
      name: p.name,
      state: p.state,
      detail: `${SECURITY_WORD[p.security]} security · ${WHO[p.gender]} · ${p.city}`,
      chip: p.notice ? ('warn' as const) : undefined,
      chipLabel: p.notice?.label,
    })),
    ...camps.map((f) => ({
      id: f.id,
      name: f.name,
      state: f.state,
      detail: [
        `${TYPE_LABEL[f.type]} · ${f.city}`,
        f.handbookUrl && 'A&O handbook',
        f.rdapAtFacility && 'RDAP',
        isHoldingFacility(f) && 'holding',
      ]
        .filter(Boolean)
        .join(' · '),
      chip: f.status !== 'OPEN' ? STATUS_TONE[f.status] : undefined,
      chipLabel: STATUS_LABEL[f.status],
    })),
  ];
  const byState = new Map<string, Row[]>();
  for (const f of [...all].sort((a, b) => a.name.localeCompare(b.name))) {
    byState.set(f.state, [...(byState.get(f.state) ?? []), f]);
  }
  const states = [...byState.keys()].sort((a, b) =>
    (STATE_NAME[a] ?? a).localeCompare(STATE_NAME[b] ?? b),
  );
  const live = camps.filter((f) => !isClosed(f)).length + prisons.length;

  return (
    <>
      <section className="band-night overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-14">
        <Container width="wide">
          <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Facilities', path: '/facilities' }]} />
          <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div>
              <Eyebrow className="!text-accent">Map &amp; directory</Eyebrow>
              <h1 className="mt-4 text-4xl text-ink lg:text-[4.25rem]">
                Every federal prison, by state
              </h1>
            </div>
            <p className="max-w-prose text-lg leading-relaxed text-ink-soft">
              {live}{' '}places, from high-security prisons to camps, taken from the
              Bureau of Prisons&rsquo; own records, with mail addresses and phone
              numbers. There&rsquo;s also a{' '}
              <a href="#map" className="text-accent underline underline-offset-4">
                map of camps, medical centers and holding facilities
              </a>
              .
            </p>
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-24" aria-labelledby="directory">
        <Container width="wide">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-6">
            <h2 id="directory" className="text-3xl text-ink">
              Directory by state
            </h2>
            <nav aria-label="Jump to state" className="flex max-w-3xl flex-wrap gap-x-1.5 gap-y-1">
              {states.map((s) => (
                <a key={s} href={`#state-${s}`} className="numeral inline-flex min-h-6 min-w-6 items-center justify-center px-1 text-base text-ink-muted hover:text-accent">
                  {s}
                </a>
              ))}
            </nav>
          </div>

          <div className="mt-4 columns-1 gap-12 md:columns-2 xl:columns-3">
            {states.map((s) => (
              <section key={s} id={`state-${s}`} className="scroll-mt-24 break-inside-avoid pt-8">
                <h3 className="flex items-baseline justify-between border-b border-rule-strong pb-2">
                  <span className="font-display text-2xl text-ink">{STATE_NAME[s] ?? s}</span>
                  <span className="numeral text-lg text-ink-faint">{byState.get(s)!.length}</span>
                </h3>
                <ul>
                  {byState.get(s)!.map((f) => (
                    <li key={f.id} className="border-b border-rule">
                      <Link href={`/facilities/${f.id}`} className="group block py-3">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="font-medium text-ink transition-colors group-hover:text-accent">
                            {f.name}
                          </span>
                          {f.chip && <Chip tone={f.chip}>{f.chipLabel}</Chip>}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {f.detail}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Container>
      </section>

      <MapSection />

      <JsonLd
        data={{
          '@type': 'ItemList',
          name: 'Federal prisons by state',
          numberOfItems: all.length,
          itemListElement: all.map((f, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_URL}/facilities/${f.id}`,
            name: f.name,
          })),
        }}
      />
    </>
  );
}
