import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { CopyBlock } from '@/components/inmates/CopyBlock';
import { RemoveForm } from '@/components/inmates/RemoveForm';
import { pageMetadata } from '@/lib/seo';
import { CASE_LABEL, fullName, getInmate, releaseText, sentenceText } from '@/lib/inmates';

export const dynamic = 'force-dynamic';
const load = cache(getInmate);

type Props = { params: Promise<{ reg: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).reg);
  if (!found) return { title: 'Not listed', robots: { index: false } };
  const n = fullName(found.inmate);
  return pageMetadata({
    title: `Write or send something to ${n}`,
    description: `Mailing address, commissary details and book rules for ${n} at ${found.prison.name}.`,
    path: `/inmates/${found.inmate.reg}`,
    // People shouldn't have this follow them in a search for their own name.
    noindex: true,
  });
}

export default async function InmatePage({ params }: Props) {
  const found = await load((await params).reg);
  if (!found) notFound();
  const { inmate, prison } = found;
  const name = fullName(inmate);
  const first = name.split(' ')[0];
  const committed = [inmate.first_name, inmate.middle_name, inmate.last_name, inmate.suffix].filter(Boolean).join(' ');
  const account = inmate.reg.replace('-', '') + inmate.last_name.toUpperCase().replace(/[^A-Z]/g, '');
  const address = [
    `${committed} ${inmate.reg}`,
    prison.mail_name,
    prison.street,
    prison.street2,
    `${prison.city}, ${prison.state} ${prison.zip}`,
  ]
    .filter(Boolean)
    .join('\n');
  const softcoverAnySource = prison.security === 'Low' || prison.security === 'Minimum';
  const checked = new Date(`${inmate.bop_checked_at}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const h2 = 'scroll-mt-24 text-2xl text-ink';
  const body = 'mt-3 max-w-prose leading-relaxed text-ink-soft';

  return (
    <>
      <section className="band-night pb-10 pt-8 sm:pb-14 sm:pt-12">
        <Container>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'Find someone', path: '/inmates' },
              { name, path: `/inmates/${inmate.reg}` },
            ]}
          />
          <h1 className="mt-7 text-4xl text-ink">{name}</h1>
          <p className="mt-3 text-lg text-ink-soft">
            {prison.name}, {prison.state}
          </p>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            {[
              ['Age', inmate.age ? String(inmate.age) : 'Not shown'],
              ['Expected out', releaseText(inmate)],
              ...(sentenceText(inmate.sentence_months) ? [['Sentence', sentenceText(inmate.sentence_months)!]] : []),
              ...(inmate.case_types?.length ? [['Type of charge', inmate.case_types.map((c) => CASE_LABEL[c]).join(', ')]] : []),
              ...(prison.security ? [['Security level', prison.security]] : []),
              ['Register number', inmate.reg],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-ink-muted">{k}</dt>
                <dd className="mt-0.5 text-xl text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 grid grid-cols-3 gap-2 sm:flex sm:gap-3">
            <ButtonLink href="#write" size="lg" className="!px-3 sm:!px-6">Write</ButtonLink>
            <ButtonLink href="#money" size="lg" className="!px-3 sm:!px-6">Money</ButtonLink>
            <ButtonLink href="#books" size="lg" className="!px-3 sm:!px-6">Books</ButtonLink>
          </div>
        </Container>
      </section>

      <Container className="grid gap-14 py-12 sm:py-16">
        <section aria-labelledby="write">
          <h2 id="write" className={h2}>Write a letter</h2>
          <p className={body}>
            Put this on the envelope exactly, with your own return address. Staff open regular mail
            and may read it. Keep it to a plain letter, and never put cash or a check in with it.
          </p>
          <div className="mt-5 max-w-xl"><CopyBlock label="Mailing address" text={address} /></div>
          {prison.has_camp && (
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">
              This prison also has a camp. The Bureau&rsquo;s locator doesn&rsquo;t say which side someone is on, but the
              register number gets the letter to the right person.
            </p>
          )}
          <p className={body}>
            Email only works after {first} adds you as a contact from inside, so a letter comes first.
          </p>
        </section>

        <section aria-labelledby="money">
          <h2 id="money" className={h2}>Put money on their books</h2>
          <p className={body}>
            You pay Western Union or MoneyGram directly and they charge a fee. Countime never touches the money. Sent
            between 7 a.m. and 9 p.m. Eastern, it usually posts in 2 to 4 hours.
          </p>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <CopyBlock label="Account number" text={account} />
            <CopyBlock label="Full name" text={committed} />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-xl text-ink">Western Union</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">
                Facility: Federal Bureau of Prisons. Code city: FBOP, DC. Attention line: the full name above.
              </p>
              <ButtonLink href="https://www.send2corrections.com/" external variant="outline" className="mt-4">Open Western Union</ButtonLink>
            </div>
            <div>
              <h3 className="text-xl text-ink">MoneyGram</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">
                Receive code: 7932. Company: Federal Bureau of Prisons, Washington, DC. Up to $300 online.
              </p>
              <ButtonLink href="https://www.moneygram.com/mgo/us/en/paybills" external variant="outline" className="mt-4">Open MoneyGram</ButtonLink>
            </div>
          </div>
          <p className={body}>
            Check the number and name twice. Money sent to the wrong account may not come back. Small amounts go
            further: if someone owes fines or restitution, larger deposits can raise what they&rsquo;re asked to pay.
          </p>
        </section>

        <section aria-labelledby="books">
          <h2 id="books" className={h2}>Send a book</h2>
          <p className={body}>
            Order from a bookstore or the publisher and ship it to the mailing address above. Put the register number
            next to the name. Paperbacks are the safest pick.
          </p>
          <p className={body}>
            {softcoverAnySource
              ? 'This is a low or minimum security prison, so you can also mail paperbacks yourself. Hardcovers still have to come from a store, book club or publisher.'
              : 'At this prison, every book has to come straight from a store, book club or publisher. Don’t mail one yourself.'}
          </p>
          <p className={body}>Other packages aren&rsquo;t allowed unless the prison approved them in writing first.</p>
        </section>

        <section aria-labelledby="careful" className="border-t border-rule pt-8">
          <h2 id="careful" className="text-xl text-ink">Before you send anything</h2>
          <p className={body}>
            We haven&rsquo;t checked {first}&rsquo;s case, and {first} didn&rsquo;t sign up for this page. The prison
            details come from the Bureau of Prisons&rsquo; public locator, checked {checked}. Any sentence or type of
            charge shown was sorted automatically from a Justice Department announcement and could be wrong. People get moved, so{' '}
            <a href="https://www.bop.gov/inmateloc/" target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
              confirm where they are
            </a>{' '}
            first. Never share your bank details or send money because someone pressured you.
          </p>
          <details className="mt-8">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-accent underline underline-offset-4">Take this page down</summary>
            <p className="mb-5 mt-3 max-w-prose leading-relaxed text-ink-soft">
              If this is you or someone close to you, send this and the page comes down right away.
            </p>
            <RemoveForm reg={inmate.reg} />
          </details>
        </section>
      </Container>
    </>
  );
}
