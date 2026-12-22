import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { Section } from '@/components/ui/Section';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import {
  faArrowUpRightFromSquare,
  faBuildingShield,
  faDownload,
  faGraduationCap,
  faLocationDot,
  faPersonRunning,
  faPhone,
  faRightToBracket,
  faShieldHeart,
  faStethoscope,
  faStore,
  faVenus,
} from '@fortawesome/free-solid-svg-icons';
import {
  getAllFacilities,
  getFacilityById,
  isHoldingFacility,
  parentFacilityLink,
  STATUS_LABEL,
  TYPE_LABEL,
  STATE_NAME,
} from '@/lib/facilities';
import {
  getCommissaryFor,
  getAmenitiesFor,
  getClassesFor,
  commissaryIsTypical,
  amenitiesAreTypical,
  classesAreTypical,
} from '@/lib/facility-defaults';
import type { Facility } from '@/types/facility';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { JsonLd, pageMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { distanceMiles } from '@/lib/geo';
import { MailCard } from '@/components/prisons/MailCard';
import { PrisonPage } from '@/components/prisons/PrisonPage';
import { describePrison, getAllPrisons, getMailFor, getPrisonById } from '@/lib/prisons';

const SECURITY_LABEL: Record<Facility['securityLevel'], string> = {
  MINIMUM: 'Minimum',
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  ADMIN: 'Administrative',
};

export async function generateStaticParams() {
  return [...getAllFacilities(), ...getAllPrisons()].map((f) => ({ id: f.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const prison = getPrisonById(id);
  if (prison) {
    const place = `${prison.city}, ${prison.state}`;
    return pageMetadata({
      title: `${prison.name} Federal Prison: Inmate Mail Address & Phone`,
      ogTitle: `${prison.name} · ${place}`,
      description: `${describePrison(prison)} in ${place}. Inmate mailing address to copy, phone number, and how to send money, books and photos to someone at ${prison.name}.`,
      path: `/facilities/${prison.id}`,
    });
  }
  const f = getFacilityById(id);
  if (!f) return { title: 'Facility not found' };
  const handbook = f.handbookUrl ? ' and the official A&O handbook' : '';
  return pageMetadata({
    title: `${f.name} — ${f.city}, ${f.state}: address, phone, handbook & programs`,
    ogTitle: `${f.name} · ${f.city}, ${STATE_NAME[f.state] ?? f.state}`,
    description: `${TYPE_LABEL[f.type]} in ${f.city}, ${STATE_NAME[f.state] ?? f.state}${f.status !== 'OPEN' ? ` (${STATUS_LABEL[f.status].toLowerCase()})` : ''}. Address, phone, security level, RDAP, self-surrender, commissary, programs${handbook}. Checked against BOP records.`,
    path: `/facilities/${f.id}`,
  });
}

export default async function FacilityProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prison = getPrisonById(id);
  if (prison) return <PrisonPage prison={prison} />;
  const facility = getFacilityById(id);
  if (!facility) notFound();
  const parent = parentFacilityLink(facility);
  const mail = getMailFor(facility.id);

  const isHolding = isHoldingFacility(facility);
  const commissary = getCommissaryFor(facility);
  const amenities = getAmenitiesFor(facility);
  const classes = getClassesFor(facility);
  const commissaryTypical = commissaryIsTypical(facility);
  const amenitiesTypical = amenitiesAreTypical(facility);
  const classesTypical = classesAreTypical(facility);
  const nearby = getAllFacilities()
    .filter((f) => f.id !== facility.id)
    .map((f) => ({ f, miles: distanceMiles(facility, f) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, 5);

  return (
    <>
      <Section className="band-night overflow-hidden pb-12 pt-10 sm:pb-16 sm:pt-14">
        <Container>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'Facilities', path: '/facilities' },
              { name: facility.name, path: `/facilities/${facility.id}` },
            ]}
          />

          <div className="mt-10 max-w-4xl">
            <p className="eyebrow !text-accent">
              {TYPE_LABEL[facility.type]} · {STATE_NAME[facility.state] ?? facility.state}
            </p>
            <h1 className="mt-4 text-4xl text-ink lg:text-[4.25rem]">
              {facility.name}
            </h1>
            <p className="mt-5 inline-flex items-center gap-2 text-lg text-ink-soft">
              <Icon icon={faLocationDot} className="text-accent" />
              {facility.city}, {facility.state}
            </p>

            {facility.status !== 'OPEN' && (
              <aside
                className={`mt-6 border-l-2 py-3 pl-4 ${
                  facility.status === 'CLOSED' ? 'border-state-closed' : 'border-state-warn'
                }`}
              >
                <p
                  className={`eyebrow ${
                    facility.status === 'CLOSED' ? '!text-state-closed' : '!text-state-warn'
                  }`}
                >
                  {STATUS_LABEL[facility.status]}
                  {facility.statusEffective &&
                    ` · ${new Date(`${facility.statusEffective}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' })}`}
                </p>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
                  {facility.statusNote}
                </p>
                {facility.statusSourceUrl && (
                  <a
                    href={facility.statusSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-xs text-accent underline underline-offset-4"
                  >
                    Source — {facility.statusSourceUrl.includes('bop.gov') ? 'Bureau of Prisons' : 'WQAD News'}
                  </a>
                )}
              </aside>
            )}

            <div className="mt-5 flex flex-wrap gap-1.5">
              {facility.gender === 'FEMALE' && (
                <Badge icon={faVenus} tone="pink">
                  Women&rsquo;s
                </Badge>
              )}
              {facility.gender === 'COED' && <Badge>Coed</Badge>}
              {isHolding && (
                <Badge icon={faBuildingShield} tone="slate">
                  Holding / detention
                </Badge>
              )}
              {facility.acceptsSelfSurrender && (
                <Badge icon={faRightToBracket} tone="sage">
                  Self-surrender
                </Badge>
              )}
              {facility.isMedical && (
                <Badge icon={faStethoscope} tone="teal">
                  Medical
                </Badge>
              )}
              {!facility.rdapAtFacility && facility.rdapAtComplex && (
                <Badge icon={faShieldHeart}>RDAP at parent prison</Badge>
              )}
              {facility.rdapAtFacility && (
                <Badge icon={faShieldHeart} tone="gold">
                  RDAP
                </Badge>
              )}
              {facility.totalPopulation && (
                <Badge>~{facility.totalPopulation} people housed</Badge>
              )}
            </div>
          </div>
        </Container>
      </Section>

      <Section className="py-10">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            {/* Left column */}
            <div className="space-y-10">
              {/* At a glance */}
              <Card title="At a glance">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Field label="Address">
                    {facility.address}
                    <br />
                    {facility.city}, {facility.state} {facility.zip}
                  </Field>
                  <Field label="Phone">
                    <a
                      href={`tel:${facility.phone.replace(/\D/g, '')}`}
                      className="hover:text-accent-hover"
                    >
                      {facility.phone}
                    </a>
                  </Field>
                  <Field label="Security level">
                    {SECURITY_LABEL[facility.securityLevel]}
                  </Field>
                  <Field label="Region">{facility.region}</Field>
                  {facility.totalPopulation && (
                    <Field label="Approximate population">
                      ~{facility.totalPopulation}
                    </Field>
                  )}
                  {parent && (
                    <Field label="Parent facility">
                      {parent.external ? (
                        <a
                          href={parent.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-accent-hover"
                        >
                          {parent.name}{' '}
                          <Icon icon={faArrowUpRightFromSquare} className="text-[0.7em]" />
                        </a>
                      ) : (
                        <Link href={parent.href} className="hover:text-accent-hover">
                          {parent.name}
                        </Link>
                      )}
                    </Field>
                  )}
                </dl>
              </Card>

              {mail && (
                <Card title="Write to someone here">
                  <MailCard mail={mail} />
                </Card>
              )}

              {/* Programs */}
              {facility.programs && facility.programs.length > 0 && (
                <Card title="Programs">
                  <div className="flex flex-wrap gap-2">
                    {facility.programs.map((p) => (
                      <span
                        key={p}
                        className="rounded-full border border-rule bg-paper-raised/80 px-3 py-1 text-[12px] text-ink-soft"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </Card>
              )}

              {/* Commissary */}
              <Card
                title="Commissary"
                icon={faStore}
                subtitle={
                  commissaryTypical
                    ? "Typical of federal facilities like this one. Specific items rotate weekly and vary by facility — what's on the shelves the week your person arrives may differ."
                    : "What this facility's commissary stocks. Items rotate; specifics may shift week to week."
                }
              >
                <div className="space-y-3">
                  {commissary.map((section) => (
                    <details
                      key={section.category}
                      className="group rounded-xl border border-rule bg-paper-raised/60 open:bg-paper-raised/90"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] font-medium text-ink">
                        <span>{section.category}</span>
                        <span className="text-[11px] text-ink-muted group-open:hidden">
                          {section.items.length} items
                        </span>
                        <span className="hidden text-[11px] text-ink-muted group-open:inline">
                          Hide
                        </span>
                      </summary>
                      <ul className="grid gap-1 px-4 pb-4 pt-1 text-[13px] leading-relaxed text-ink-soft sm:grid-cols-2">
                        {section.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <span aria-hidden className="mt-1 inline-block h-1 w-1 shrink-0 rounded-full bg-accent/60" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
                </div>
              </Card>

              {/* Amenities & Rec */}
              <Card
                title="Amenities & rec"
                icon={faPersonRunning}
                subtitle={
                  amenitiesTypical
                    ? 'Typical for facilities like this one. Specific equipment and access varies.'
                    : undefined
                }
              >
                <ul className="grid gap-2 sm:grid-cols-2">
                  {amenities.map((a) => (
                    <li
                      key={a}
                      className="flex items-start gap-2 text-[14px] leading-relaxed text-ink-soft"
                    >
                      <span aria-hidden className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full bg-accent/60" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              {/* Classes */}
              <Card
                title="Classes & education"
                icon={faGraduationCap}
                subtitle={
                  classesTypical
                    ? 'Typical at a facility like this one. Course catalogs change each quarter and depend on staffing.'
                    : undefined
                }
              >
                <ul className="grid gap-2 sm:grid-cols-2">
                  {classes.map((c) => (
                    <li
                      key={c}
                      className="flex items-start gap-2 text-[14px] leading-relaxed text-ink-soft"
                    >
                      <span aria-hidden className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full bg-accent/60" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              {/* Notes */}
              {facility.notes && (
                <Card title="Notes">
                  <p className="text-[15px] leading-relaxed text-ink-soft">
                    {facility.notes}
                  </p>
                </Card>
              )}
            </div>

            {/* Right column */}
            <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
              <Card title="Documents">
                <div className="flex flex-col gap-3">
                  {facility.handbookUrl && (
                    <ButtonLink
                      href={facility.handbookUrl}
                      external
                      variant="primary"
                      size="md"
                    >
                      <Icon icon={faDownload} />
                      A&amp;O Handbook (PDF)
                    </ButtonLink>
                  )}
                  {facility.voluntarySurrenderUrl && (
                    <ButtonLink
                      href={facility.voluntarySurrenderUrl}
                      external
                      variant="outline"
                      size="md"
                    >
                      <Icon icon={faRightToBracket} />
                      Voluntary surrender instructions (PDF)
                    </ButtonLink>
                  )}
                  <ButtonLink
                    href={facility.bopUrl}
                    external
                    variant="outline"
                    size="md"
                  >
                    Official BOP page
                    <Icon icon={faArrowUpRightFromSquare} className="text-[11px]" />
                  </ButtonLink>
                </div>
                <p className="mt-4 text-[12px] leading-relaxed text-ink-muted">
                  {facility.handbookUrl ? (
                    <>
                      The Admission &amp; Orientation handbook is the camp&rsquo;s own
                      rulebook — issued to every new arrival in their first week.
                    </>
                  ) : (
                    <>
                      BOP does not publish an Admission &amp; Orientation handbook for
                      this facility. The Bureau-wide{' '}
                      <a
                        href="https://www.bop.gov/policy/progstat/1315_08.pdf"
                        className="underline underline-offset-2"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        A&amp;O program statement
                      </a>{' '}
                      covers what every institution has to tell new arrivals.
                    </>
                  )}
                </p>
                {facility.acceptsSelfSurrender ? (
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                    This facility accepts <strong className="text-ink">voluntary
                    self-surrender</strong> when the court allows it. The U.S.
                    Marshals Service will confirm the exact date and reporting
                    time after BOP designation.
                  </p>
                ) : isHolding ? (
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                    This is a pre-trial or in-transit facility — it is generally
                    not where people report to start a sentence.
                  </p>
                ) : null}
              </Card>

              <Card title="Get in touch">
                <p className="text-[14px] leading-relaxed text-ink-soft">
                  Calls to a federal facility ring through the front desk, not the
                  housing units. Use this number for general questions —
                  visitation, mail policy, intake schedule.
                </p>
                <a
                  href={`tel:${facility.phone.replace(/\D/g, '')}`}
                  className="mt-3 inline-flex items-center gap-2 text-[15px] font-medium text-ink hover:text-accent-hover"
                >
                  <Icon icon={faPhone} className="text-accent" />
                  {facility.phone}
                </a>
              </Card>

              <p className="rounded-xl border border-rule bg-paper-raised/60 px-4 py-3 text-[12px] italic leading-relaxed text-ink-muted">
                Compiled from public BOP sources
                {facility.dataLastVerified
                  ? `, last reviewed ${formatDate(facility.dataLastVerified)}`
                  : ''}
                . Things change quickly inside — verify with the facility before
                making decisions.
              </p>
            </aside>
          </div>
        </Container>
      </Section>

      <Section className="border-t border-rule py-14 sm:py-20">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="eyebrow">Nearby facilities</h2>
              <ul className="mt-4 border-t border-rule">
                {nearby.map(({ f, miles }) => (
                  <li key={f.id} className="border-b border-rule">
                    <Link href={`/facilities/${f.id}`} className="group flex items-baseline justify-between gap-4 py-4">
                      <span>
                        <span className="font-display text-xl text-ink transition-colors group-hover:text-accent">{f.name}</span>
                        <span className="block text-xs text-ink-muted">
                          {TYPE_LABEL[f.type]} · {f.city}, {f.state}
                          {f.status !== 'OPEN' ? ` · ${STATUS_LABEL[f.status]}` : ''}
                        </span>
                      </span>
                      <span className="numeral shrink-0 text-lg text-ink-faint">{Math.round(miles)} mi</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/facilities" className="mt-5 inline-block text-sm font-semibold text-accent hover:text-accent-hover">
                All facilities by state →
              </Link>
            </div>
            <div className="band-night self-start p-7 sm:p-9">
              <p className="eyebrow !text-accent">Release calculator</p>
              <p className="mt-3 font-display text-3xl leading-tight text-ink">
                When could someone at {facility.name} come home?
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Good conduct time, First Step Act credits and halfway-house dates on one timeline, with each rule cited.
              </p>
              <Link
                href="/calculator"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-colors hover:bg-accent-hover"
              >
                Estimate a date <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      <JsonLd
        data={{
          '@type': 'GovernmentBuilding',
          '@id': `${SITE_URL}/facilities/${facility.id}#place`,
          name: facility.name,
          url: `${SITE_URL}/facilities/${facility.id}`,
          telephone: facility.phone,
          address: {
            '@type': 'PostalAddress',
            streetAddress: facility.address,
            addressLocality: facility.city,
            addressRegion: facility.state,
            postalCode: facility.zip,
            addressCountry: 'US',
          },
          geo: { '@type': 'GeoCoordinates', latitude: facility.lat, longitude: facility.lng },
          sameAs: facility.bopUrl,
        }}
      />
    </>
  );
}

function Card({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded border border-rule bg-paper-raised/80 p-6 shadow-raise backdrop-blur sm:p-7">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl leading-tight tracking-[-0.02em] text-ink">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
              {subtitle}
            </p>
          )}
        </div>
        {icon && (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-sunk text-accent">
            <Icon icon={icon} />
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="eyebrow text-[10px] text-ink-muted">{label}</dt>
      <dd className="mt-1 text-[14px] leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

function Badge({
  children,
  icon,
  tone = 'sage',
}: {
  children: React.ReactNode;
  icon?: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  tone?: 'sage' | 'gold' | 'teal' | 'pink' | 'slate';
}) {
  const tones = {
    sage: 'bg-accent/15 text-accent',
    gold: 'bg-tone-rdap/20 text-tone-rdap',
    teal: 'bg-tone-medical/15 text-tone-medical',
    pink: 'bg-tone-women/20 text-tone-women',
    slate: 'bg-tone-holding/15 text-tone-holding',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${tones[tone]}`}
    >
      {icon && <Icon icon={icon} className="text-[11px]" />}
      {children}
    </span>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
