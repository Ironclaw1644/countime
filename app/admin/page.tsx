import { PICKER_LIVE } from '@/lib/flags';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { adminConfigured, isAdmin } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { fullName } from '@/lib/prisoners';
import { login, logout, setHidden } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

type Row = {
  public_id: string; reg: string; first_name: string; middle_name: string; last_name: string; suffix: string;
  facility_code: string; district: string | null; hidden: boolean; hidden_reason: string | null;
  left_at: string | null; left_reason: string | null;
};
type Removal = { id: string; reg: string; relationship: string | null; email: string | null; note: string | null; auto_hidden: boolean; created_at: string };
type Check = { id: number; ran_at: string; checked: number; came_in: number; left_released: number; left_halfway_or_home: number; left_other: number; moved: number; listed_after: number };

const ROW = 'public_id,reg,first_name,middle_name,last_name,suffix,facility_code,district,hidden,hidden_reason,left_at,left_reason';
const WHO: Record<string, string> = { self: 'The person', family: 'Family or friend', attorney: 'Their lawyer', victim: 'Harmed by this person', other: 'Someone else' };
const LEFT: Record<string, string> = { released: 'Released', halfway_or_home: 'Halfway house or home', not_in_custody: 'Not in custody' };
const input = 'h-12 w-full rounded border border-rule-strong bg-paper-raised px-3 text-base text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';
const when = (s: string) => new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const status = (r: Row) => (r.hidden ? 'Hidden' : r.left_at ? `Off the list: ${LEFT[r.left_reason ?? ''] ?? 'left'}` : 'Showing');

function Toggle({ reg, hide, label }: { reg: string; hide: boolean; label: string }) {
  return (
    <form action={setHidden}>
      <input type="hidden" name="reg" value={reg} />
      <input type="hidden" name="hide" value={hide ? '1' : '0'} />
      <Button type="submit" variant="outline" className="min-h-11">{label}</Button>
    </form>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ e?: string; q?: string }> }) {
  if (!PICKER_LIVE) notFound();
  const sp = await searchParams;
  if (!(await isAdmin())) {
    return (
      <Container width="narrow" className="min-h-[60vh] py-16">
        <h1 className="text-3xl text-ink">Admin</h1>
        {adminConfigured() ? (
          <form action={login} className="mt-6 grid max-w-sm gap-4">
            <label htmlFor="password" className="text-sm text-ink-soft">Password</label>
            <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
            {sp.e && (
              <p role="alert" className="text-sm text-state-warn">
                {sp.e === 'slow_down' ? 'Too many tries. Wait 15 minutes.' : 'That password isn’t right.'}
              </p>
            )}
            <Button type="submit" size="lg">Sign in</Button>
          </form>
        ) : (
          <p className="mt-4 text-ink-soft">Admin isn’t set up here.</p>
        )}
      </Container>
    );
  }

  const db = supabaseAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const count = () => db.from('inmates').select('reg', { count: 'exact', head: true });
  const q = String(sp.q ?? '').trim().slice(0, 80);
  const digits = q.replace(/\D/g, '');
  let find = db.from('inmates').select(ROW);
  if (digits.length === 8) find = find.eq('reg', `${digits.slice(0, 5)}-${digits.slice(5)}`);
  else for (const w of q.toLowerCase().replace(/[^\p{L}\s'-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 5)) find = find.ilike('search_name', `%${w}%`);

  const [live, hidden, left, openRes, checksRes, foundRes] = await Promise.all([
    count().eq('hidden', false).is('left_at', null).or(`release_date.is.null,release_date.gte.${today}`),
    count().eq('hidden', true),
    count().not('left_at', 'is', null),
    db.from('inmate_removals').select('id,reg,relationship,email,note,auto_hidden,created_at').is('reviewed_at', null).order('created_at', { ascending: false }).limit(100),
    db.from('inmate_checks').select('*').order('ran_at', { ascending: false }).limit(6),
    q ? find.order('last_name').order('first_name').limit(50) : Promise.resolve({ data: [], error: null }),
  ]);
  for (const r of [live, hidden, left, openRes, checksRes, foundRes]) if (r.error) throw new Error(`admin_failed: ${r.error.message}`);
  const open = (openRes.data ?? []) as Removal[];
  const checks = (checksRes.data ?? []) as Check[];
  const found = (foundRes.data ?? []) as Row[];
  const regs = [...new Set(open.map((r) => r.reg))];
  const { data: people } = regs.length ? await db.from('inmates').select(ROW).in('reg', regs) : { data: [] };
  const byReg = new Map(((people ?? []) as Row[]).map((p) => [p.reg, p]));
  const n = (x: number | null) => (x ?? 0).toLocaleString('en-US');

  return (
    <Container className="grid gap-14 py-10 sm:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl text-ink">Prisoner list admin</h1>
          <p className="mt-2 text-ink-soft">{n(live.count)} showing, {n(hidden.count)} hidden, {n(left.count)} no longer in prison</p>
        </div>
        <form action={logout}><Button type="submit" variant="ghost">Sign out</Button></form>
      </header>

      <section aria-labelledby="takedowns">
        <h2 id="takedowns" className="text-2xl text-ink">Takedown requests ({open.length})</h2>
        {open.length === 0 && <p className="mt-3 text-ink-soft">Nothing waiting.</p>}
        <ul className="mt-3">
          {open.map((r) => {
            const p = byReg.get(r.reg);
            return (
              <li key={r.id} className="grid gap-3 border-b border-rule py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="text-lg text-ink">{p ? fullName(p) : 'Not on the list'} <span className="text-sm text-ink-muted">{r.reg}</span></p>
                  <p className="text-sm text-ink-muted">
                    {when(r.created_at)} · {WHO[r.relationship ?? 'other'] ?? 'Someone else'}{r.email ? ` · ${r.email}` : ''} · {p?.hidden ? 'page is down' : 'page is still up'}
                  </p>
                  {r.note && <p className="mt-1 max-w-prose whitespace-pre-wrap break-words text-ink-soft">{r.note}</p>}
                </div>
                {p && (
                  <div className="flex gap-2">
                    <Toggle reg={r.reg} hide label={p.hidden ? 'Keep it down' : 'Take it down'} />
                    <Toggle reg={r.reg} hide={false} label={p.hidden ? 'Put it back' : 'Leave it up'} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="search">
        <h2 id="search" className="text-2xl text-ink">Find anyone</h2>
        <form className="mt-3 flex max-w-xl gap-2">
          <label htmlFor="q" className="sr-only">Name or register number</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name or register number" className={input} />
          <Button type="submit">Search</Button>
        </form>
        {q && found.length === 0 && <p className="mt-4 text-ink-soft">No match.</p>}
        <ul className="mt-3">
          {found.map((p) => (
            <li key={p.reg} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
              <div>
                {p.hidden || p.left_at
                  ? <span className="text-lg text-ink">{fullName(p)}</span>
                  : <Link href={`/prisoners/${p.public_id}`} className="text-lg text-ink underline-offset-4 hover:underline">{fullName(p)}</Link>}
                <p className="text-sm text-ink-muted">{p.reg} · {p.facility_code} · {status(p)}</p>
              </div>
              <Toggle reg={p.reg} hide={!p.hidden} label={p.hidden ? 'Put back' : 'Hide'} />
            </li>
          ))}
        </ul>
        {found.length === 50 && <p className="mt-3 text-sm text-ink-muted">Showing the first 50. Add more of the name to narrow it.</p>}
      </section>

      <section aria-labelledby="checks">
        <h2 id="checks" className="text-2xl text-ink">Month-end checks</h2>
        {checks.length === 0 && <p className="mt-3 text-ink-soft">None yet. The first one runs December 31.</p>}
        <ul className="mt-3">
          {checks.map((c) => (
            <li key={c.id} className="border-b border-rule py-3 text-ink-soft">
              <span className="text-ink">{when(c.ran_at)}</span>: {n(c.came_in)} new, {n(c.left_released)} released, {n(c.left_halfway_or_home)} to a halfway house or home, {n(c.left_other)} out of custody, {n(c.moved)} moved. {n(c.listed_after)} on the list after.
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
