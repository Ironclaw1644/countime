import Link from 'next/link';
import { CopyBlock } from '@/components/prisoners/CopyBlock';
import type { MailAddress } from '@/lib/prisons';

/** The mail address, laid out the way it goes on the envelope. */
export function MailCard({ mail }: { mail: MailAddress }) {
  const envelope = (lines: string[]) => ['Their full name, register number', ...lines].join('\n');
  return (
    <div className="space-y-4">
      <CopyBlock label={mail.label ?? 'Mail address'} text={envelope(mail.lines)} />
      {mail.also && <CopyBlock label={mail.also.label} text={envelope(mail.also.lines)} />}
      <p className="text-sm leading-relaxed text-ink-soft">
        {mail.shared && (
          <>The Bureau of Prisons doesn&rsquo;t list a separate address for this camp, so this is the main one. </>
        )}
        Put the register number on every piece of mail. Don&rsquo;t send money here.{' '}
        <Link href="/guides/write-a-prisoner-free" className="text-accent underline underline-offset-4">
          How to write someone
        </Link>
      </p>
    </div>
  );
}
