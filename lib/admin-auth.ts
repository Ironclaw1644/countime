import 'server-only';
import { createHmac, scryptSync, timingSafeEqual } from 'crypto';
import { cookies, headers } from 'next/headers';
import { hashIp } from './subscribers';
import { supabaseAdmin } from './supabase-admin';

/**
 * One shared admin password, stored only as a salted scrypt hash in
 * COUNTIME_ADMIN_HASH ("salt:hash", hex). Sessions are signed, expiring
 * cookies; changing the password or secret signs everyone out.
 */
const COOKIE = 'ct_admin';
const MAX_AGE = 60 * 60 * 24 * 14;
const WINDOW_MS = 15 * 60_000;
const MAX_PER_IP = 5;
const MAX_TOTAL = 30;

const hash = () => process.env.COUNTIME_ADMIN_HASH ?? '';
const secret = () => process.env.COUNTIME_ADMIN_SECRET ?? '';
export const adminConfigured = () => /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(hash()) && secret().length >= 32;

const sign = (exp: string) => createHmac('sha256', secret()).update(`${exp}|${hash()}`).digest('hex');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  return Boolean(exp && sig && /^\d+$/.test(exp) && Number(exp) > Date.now() && same(sig, sign(exp)));
}

export async function signIn(password: string): Promise<'ok' | 'wrong' | 'slow_down'> {
  if (!adminConfigured()) return 'wrong';
  const db = supabaseAdmin();
  const h = await headers();
  const ip_hash = hashIp(h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip'));
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { data, error } = await db.from('admin_logins').select('ip_hash').eq('ok', false).gte('created_at', since).limit(MAX_TOTAL);
  // If attempts can't be counted, don't accept guesses.
  if (error || data.length >= MAX_TOTAL || data.filter((r) => r.ip_hash === ip_hash).length >= MAX_PER_IP) return 'slow_down';

  const [salt, want] = hash().split(':');
  const ok = same(scryptSync(password.slice(0, 200), Buffer.from(salt, 'hex'), 64).toString('hex'), want);
  await db.from('admin_logins').insert({ ip_hash, ok });
  if (!ok) return 'wrong';
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/admin', maxAge: MAX_AGE,
  });
  return 'ok';
}

export async function signOut() {
  (await cookies()).set(COOKIE, '', { path: '/admin', maxAge: 0 });
}
