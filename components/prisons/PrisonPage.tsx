import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Section } from '@/components/ui/Section';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { JsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { STATE_NAME } from '@/lib/facilities';
import {
  describePrison,
  getMailFor,
  nearbyPrisons,
  sameSite,
  SECURITY_WORD,
  WHO,
  type PlaceLink,
  type Prison,
} from '@/lib/prisons';
import { MailCard } from './MailCard';

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

const link = 'text-accent underline underline-offset-4';

export function PrisonPage({ prison: p }: { prison: Prison }) {
  const mail = getMailFor(p.id);
  const site = sameSite(p);
  const nearby = nearbyPrisons(p, site.map((s) => s.id));
  const anyonePaperback = p.security === 'LOW' || p.security === 'MINIMUM';
  const tel = `tel:${p.phone.replace(/\D/g, '')}`;

  return (
    <>
      <section className="band-night overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-14">
        <Container>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'Prisons', path: '/facilities' },
              { name: p.name, path: `/facilities/${p.id}` },
            ]}
          />
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:items-start">
            <div>
              <h1 className="text-4xl text-ink lg:text-[4.25rem]">{p.name}</h1>
              <p className="mt-5 max-w-prose text-lg leading-relaxed text-ink-soft">
                {describePrison(p)} in {p.city}, {STATE_NAME[p.state] ?? p.state}.
                {p.population
                  ? ` It held ${p.population.toLocaleString('en-US')} people on ${day(p.populationAsOf!)}.`
                  : ''}
              </p>
              {p.notice && (
                <aside className="mt-7 max-w-prose border-l-2 border-state-warn py-1 pl-4">
                  <p className="font-semibold text-state-warn">{p.notice.label}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    {p.notice.text}{' '}
                    <a href={p.notice.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
                      Source: {p.notice.sourceName}
                    </a>
                  </p>
                </aside>
              )}
            </div>
            {mail && <MailCard mail={mail} />}
          </div>
        </Container>
      </section>

      <Section className="py-14 sm:py-20">
        <Container>
          <div className="grid gap-14 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-10">
              <Block title="Send money">
                Money doesn&rsquo;t go to {p.name}. Use Western Union, MoneyGram or a money order, with their register
                number and last name as the account. <Link href="/guides/send-money-to-federal-inmate" className={link}>Codes and steps</Link>
              </Block>
              <Block title="Send books">
                {anyonePaperback
                  ? 'Anyone can mail paperbacks and magazines here, including you, because it’s low security. Hardcovers and newspapers have to come from a bookstore, book club or publisher.'
                  : 'Every book, magazine and newspaper has to come from a bookstore, book club or publisher at this security level. You can’t mail one from home.'}{' '}
                Use the mail address on this page.{' '}
                <Link href="/guides/send-books-to-federal-inmate" className={link}>How to order</Link>
              </Block>
              <Block title="Visit">
                They have to put you on their visiting list, and the Bureau of Prisons has to clear you, before you can
                go. Hours change, so call or check{' '}
                <a href={p.bopUrl} target="_blank" rel="noopener noreferrer" className={link}>
                  this prison&rsquo;s official page
                </a>{' '}
                before you travel.
              </Block>
              <Block title="Check they’re still here">
                People get moved. Look them up at{' '}
                <a href="https://www.bop.gov/inmateloc/" target="_blank" rel="noopener noreferrer" className={link}>
                  bop.gov
                </a>{' '}
                right before you mail, send money or drive out.
              </Block>
            </div>

            <dl className="self-start border-t border-rule">
              <Fact label="Security">{SECURITY_WORD[p.security]}</Fact>
              <Fact label="Holds">{WHO[p.gender].replace(/^./, (c) => c.toUpperCase())}</Fact>
              <Fact label="Phone">
                <a href={tel} className="hover:text-accent">
                  {p.phone}
                </a>
              </Fact>
              <Fact label="Street address">
                {p.address}
                <br />
                {p.city}, {p.state} {p.zip}
              </Fact>
              {p.population && <Fact label="People held">{p.population.toLocaleString('en-US')}</Fact>}
              {p.complexName && <Fact label="Part of">{p.complexName}</Fact>}
            </dl>
          </div>
        </Container>
      </Section>

      <Section className="border-t border-rule py-14 sm:py-20">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-12">
              {site.length > 0 && <Places title="On the same grounds" places={site} />}
              <div>
                <Places title="Closest other prisons" places={nearby} />
                <Link href="/facilities#directory" className="mt-5 inline-block text-sm font-semibold text-accent hover:text-accent-hover">
                  All federal prisons by state
                </Link>
              </div>
            </div>
            <div className="band-night self-start p-7 sm:p-9">
              <p className="font-display text-3xl leading-tight text-ink">When could they come home?</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Put in the sentence and see good time, First Step Act credits and halfway-house dates.
              </p>
              <Link
                href="/calculator"
                className="mt-6 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-on transition-colors hover:bg-accent-hover"
              >
                Estimate a date
              </Link>
            </div>
          </div>
          <p className="mt-12 max-w-prose text-xs leading-relaxed text-ink-muted">
            From Bureau of Prisons records{p.populationAsOf ? `, headcount dated ${day(p.populationAsOf)}` : ''}. Countime
            isn&rsquo;t part of the Bureau of Prisons.
          </p>
        </Container>
      </Section>

      <JsonLd
        data={{
          '@type': 'GovernmentBuilding',
          '@id': `${SITE_URL}/facilities/${p.id}#place`,
          name: p.name,
          url: `${SITE_URL}/facilities/${p.id}`,
          telephone: p.phone,
          address: {
            '@type': 'PostalAddress',
            streetAddress: p.address,
            addressLocality: p.city,
            addressRegion: p.state,
            postalCode: p.zip,
            addressCountry: 'US',
          },
          geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
          sameAs: p.bopUrl,
        }}
      />
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-2xl text-ink">{title}</h2>
      <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-soft">{children}</p>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-4 border-b border-rule py-3.5">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="text-base text-ink">{children}</dd>
    </div>
  );
}

function Places({ title, places }: { title: string; places: PlaceLink[] }) {
  return (
    <div>
      <h2 className="font-display text-2xl text-ink">{title}</h2>
      <ul className="mt-4 border-t border-rule">
        {places.map((x) => (
          <li key={x.id} className="border-b border-rule">
            <Link href={`/facilities/${x.id}`} className="group flex items-baseline justify-between gap-4 py-4">
              <span>
                <span className="font-medium text-ink transition-colors group-hover:text-accent">{x.name}</span>
                <span className="block text-xs text-ink-muted">{x.detail}</span>
              </span>
              {x.miles !== undefined && (
                <span className="numeral shrink-0 text-lg text-ink-faint">{Math.round(x.miles)} mi</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
