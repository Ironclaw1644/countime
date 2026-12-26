import Image from 'next/image';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { CopyValue } from './CopyValue';

/** Who it's going to. Pages about nobody in particular use EXAMPLE. */
export type Recipient = {
  /** Full legal name, the way BOP has it */
  name: string;
  /** 12345-678 */
  reg: string;
  lastName: string;
  mail: { prison: string; street: string; street2?: string; city: string; state: string; zip: string };
  example?: boolean;
};

export const EXAMPLE: Recipient = {
  name: 'JOHN DOE',
  reg: '12345-678',
  lastName: 'DOE',
  mail: { prison: 'FCI LEWISBURG', street: 'P.O. BOX 1000', city: 'LEWISBURG', state: 'PA', zip: '17837' },
  example: true,
};

export const accountNumber = (r: Recipient) =>
  r.reg.replace(/\D/g, '') + r.lastName.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');

const out = 'text-accent underline underline-offset-4';

/** What the front of the envelope should look like. Always paper white, in both themes. */
export function Envelope({ to }: { to: Recipient }) {
  const m = to.mail;
  return (
    <figure>
      <div className="w-full max-w-xl rounded-sm border border-[#cfc6b8] bg-[#fdfcf9] p-4 text-[#1d1a16] shadow-raise sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm leading-snug text-[#5d564c]">
            Your name
            <br />
            Your street or P.O. box
            <br />
            Your city, state, ZIP
          </p>
          <span className="grid h-16 w-14 shrink-0 place-items-center border border-dashed border-[#a89d8c] text-center text-xs text-[#5d564c]">
            Stamp
          </span>
        </div>
        <p className="ml-[14%] mt-8 text-[1.0625rem] font-medium leading-relaxed sm:ml-[30%] sm:mt-10 sm:text-lg">
          <span className="bg-[#ffe2ad] box-decoration-clone px-1 -mx-1">
            {to.name} {to.reg}
          </span>
          <br />
          {m.prison}
          <br />
          {m.street}
          <br />
          {m.street2 && (
            <>
              {m.street2}
              <br />
            </>
          )}
          {m.city}, {m.state} {m.zip}
        </p>
      </div>
      <figcaption className="mt-3 flex max-w-xl flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm leading-relaxed text-ink-muted">
        <span className="min-w-0 flex-[1_1_16rem]">
          Name and register number go on the first line together. The address goes under it.
          {to.example ? ' This one is made up, so use your person’s name, number and prison.' : ''}
        </span>
        {!to.example && (
          <CopyValue
            label="the whole address"
            text="Copy address"
            value={[`${to.name} ${to.reg}`, m.prison, m.street, m.street2, `${m.city}, ${m.state} ${m.zip}`].filter(Boolean).join('\n')}
          />
        )}
      </figcaption>
    </figure>
  );
}

/** "In this box, type this", with a copy button for each. */
function Fill({ rows, copy }: { rows: [box: string, type: string, copyable?: boolean][]; copy: boolean }) {
  return (
    <dl className="mt-4 max-w-xl border-t border-rule">
      {rows.map(([box, type, copyable = true]) => (
        <div key={box} className="flex min-h-14 items-center justify-between gap-4 border-b border-rule py-2.5">
          <div className="min-w-0">
            <dt className="text-sm text-ink-muted">{box}</dt>
            <dd className="mt-0.5 select-all break-words text-base font-semibold text-ink">
              {/* keep a register number on one line */}
              {type.split(/(\d{5}-\d{3})/).map((t, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{t}</span> : t))}
            </dd>
          </div>
          {copy && copyable && <CopyValue label={box} value={type} />}
        </div>
      ))}
    </dl>
  );
}

function Step({ n, title, children, picture }: { n: number; title: string; children?: ReactNode; picture?: ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] gap-x-3 sm:grid-cols-[2.5rem_1fr]">
      <span aria-hidden className="numeral text-2xl leading-8 text-accent">
        {n}
      </span>
      <div className={picture ? 'grid gap-5 md:grid-cols-[1fr_auto] md:gap-10' : undefined}>
        <div>
          <h4 className="text-lg font-semibold leading-8 text-ink">{title}</h4>
          {children && <div className="mt-1 max-w-prose space-y-3 text-base leading-relaxed text-ink-soft">{children}</div>}
        </div>
        {picture}
      </div>
    </li>
  );
}

function Screen({ src, alt, w, h, wide = false }: { src: string; alt: string; w: number; h: number; wide?: boolean }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={w}
      height={h}
      sizes={wide ? '(min-width: 640px) 26rem, 85vw' : '14rem'}
      className={`h-auto rounded-md border border-rule-strong ${wide ? 'w-full max-w-[26rem]' : 'w-[13rem] self-start'}`}
    />
  );
}

export function WesternUnionSteps({ to }: { to: Recipient }) {
  return (
    <div>
      <ol className="space-y-10">
        <Step
          n={1}
          title="Open Send2Corrections"
          picture={<Screen src="/how/wu-login.jpg" alt="Send2Corrections welcome screen with a yellow Log in button and a Register link under it" w={560} h={1130} />}
        >
          <p>
            It&rsquo;s Western Union&rsquo;s app for prisons. Get it for{' '}
            <a className={out} href="https://apps.apple.com/us/app/send2corrections/id6443923390" target="_blank" rel="noopener noreferrer">
              iPhone
            </a>{' '}
            or{' '}
            <a className={out} href="https://play.google.com/store/apps/details?id=com.westernunion.cpayapp" target="_blank" rel="noopener noreferrer">
              Android
            </a>
            , or use{' '}
            <a className={out} href="https://www.send2corrections.com/" target="_blank" rel="noopener noreferrer">
              send2corrections.com
            </a>
            .
          </p>
          <p>
            Tap <strong className="text-ink">Register</strong>{' '}
            if it&rsquo;s your first time. If you already have a
            Western Union login, it works here too.
          </p>
        </Step>
        <Step
          n={2}
          title="Tap Send, then Someone new"
          picture={<Screen src="/how/wu-receiver.jpg" alt="Who are you sending to? screen with Someone new at the top and saved people under it" w={560} h={1130} />}
        >
          <p>In the picture, the saved person shows a number and last name run together. That&rsquo;s the format you need.</p>
        </Step>
        <Step n={3} title="Type this in each box">
          <Fill
            copy={!to.example}
            rows={[
              ['Facility', 'Federal Bureau of Prisons'],
              ['Account number or ID', accountNumber(to)],
              ['Name, or Attention', to.name],
              ['Code city, if it asks', 'FBOP, DC'],
            ]}
          />
          <p>
            The account number is the 8-digit register number with no dash, then the last name with no space.
            {to.example ? ' For John Doe, 12345-678, that’s 12345678DOE.' : ''} The box names can be a little different in
            the app.
          </p>
        </Step>
        <Step
          n={4}
          title="Put in the amount and how you’ll pay"
          picture={<Screen src="/how/wu-amount.jpg" alt="Transfer amount screen with a box for dollars, a choice of card or cash in the store, the fee and the total" w={560} h={1130} />}
        >
          <p>
            Up to $300 at a time. Choose <strong className="text-ink">Debit or credit card</strong>, or{' '}
            <strong className="text-ink">Pay Cash (in-store)</strong> to finish at a Western Union counter.
          </p>
          <p>The fee and total show at the bottom before you pay. The amounts in the picture are only an example.</p>
        </Step>
        <Step n={5} title="Check the name and number, then send">
          <p>
            Read the account number one more time. Save the tracking number they give you, called an MTCN, in case you have
            to ask about it.
          </p>
        </Step>
      </ol>
      <p className="mt-8 max-w-prose text-sm leading-relaxed text-ink-muted">
        Pictures are from Western Union&rsquo;s app store page. Countime isn&rsquo;t connected to Western Union.
      </p>
    </div>
  );
}

export function MoneyGramSteps({ to }: { to: Recipient }) {
  return (
    <div>
      <ol className="space-y-10">
        <Step
          n={1}
          title="Open MoneyGram and sign in"
          picture={<Screen wide src="/how/mg-find.jpg" alt="MoneyGram page that says log in to search for the correctional facility, with a Find my facility button" w={780} h={330} />}
        >
          <p>
            Use the MoneyGram app or{' '}
            <a className={out} href="https://www.moneygram.com/us/en/services/bill-pay/send-money-to-inmate" target="_blank" rel="noopener noreferrer">
              this MoneyGram page
            </a>
            . Sign up if it&rsquo;s your first time.
          </p>
        </Step>
        <Step n={2} title="Choose Pay bills, not Send money">
          <p>
            Prison money goes through as a bill. Search for <strong className="text-ink">7932</strong> and pick{' '}
            <strong className="text-ink">Federal Bureau of Prisons</strong>.
          </p>
        </Step>
        <Step
          n={3}
          title="Type this in each box"
          picture={<Screen wide src="/how/mg-form.jpg" alt="Sample MoneyGram bill form filled in: company Federal Bureau of Prisons, Washington DC, receive code 7932, account number 12345678JONES, amount 100 dollars, and the person’s full name" w={960} h={722} />}
        >
          <Fill
            copy={!to.example}
            rows={[
              ['Company name', 'Federal Bureau of Prisons'],
              ['City and state', 'Washington, DC'],
              ['Receive code', '7932'],
              ['Account number', accountNumber(to)],
              ['Beneficiary, or Message', to.name],
              ['Amount', 'Up to $300 online', false],
            ]}
          />
          <p>
            The picture is the Bureau of Prisons&rsquo; own sample of the paper form. The app asks for the same things, but
            it can look different.
          </p>
        </Step>
        <Step n={4} title="Check the name and number, then pay">
          <p>Online, use a Visa or Mastercard. Keep the reference number in case you have to ask about it.</p>
        </Step>
      </ol>
      <p className="mt-8 max-w-prose text-base leading-relaxed text-ink-soft">
        <strong className="text-ink">Paying cash?</strong> Go to a MoneyGram location, ask for the bill payment form, and
        fill it in the same way.
      </p>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">Countime isn&rsquo;t connected to MoneyGram.</p>
    </div>
  );
}

export function AmazonSteps({ to, button = true }: { to: Recipient; button?: boolean }) {
  const m = to.mail;
  return (
    <div>
      <ol className="space-y-8">
        <Step n={1} title="Find the book on Amazon and pick Paperback" />
        <Step n={2} title="Choose New">
          <p>
            Not used, and not from another seller. Before you order, make sure it&rsquo;s both shipped and sold by
            Amazon.com. A prison can send back a book from a third-party seller.
          </p>
        </Step>
        <Step n={3} title="Add the prison as the delivery address">
          <Fill
            copy={!to.example}
            rows={[
              ['Full name', `${to.name} ${to.reg}`],
              ['Address', m.street],
              ['Apt, suite, unit', m.street2 ? `${m.prison}, ${m.street2}` : m.prison],
              ['City', m.city],
              ['State', m.state],
              ['ZIP code', m.zip],
              ['Phone number', 'Your own number', false],
            ]}
          />
          <p>The register number has to be next to the name, or the mail room may not know who it&rsquo;s for.</p>
        </Step>
        <Step n={4} title="Order just the book">
          <p>
            No gift wrap and nothing else in the box. If Amazon says it can&rsquo;t deliver to that address, try another
            copy that Amazon itself ships.
          </p>
        </Step>
      </ol>
      {button && (
        <ButtonLink href="https://www.amazon.com/books" external variant="outline" className="mt-7">
          Find a book on Amazon
        </ButtonLink>
      )}
    </div>
  );
}
