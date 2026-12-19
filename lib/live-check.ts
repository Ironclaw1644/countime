import 'server-only';
import { supabaseAdmin } from './supabase-admin';

/**
 * Looks someone up in the BOP locator at the moment their name comes up, so a
 * letter doesn't go to a prison they've already left. At most once a day per
 * person, and it stops for a day if BOP ever says no.
 */
const PER_MINUTE = 20;
const TIMEOUT_MS = 5000;

type Row = { reg: string; facility_code: string; bop_checked_at: string };
export type Fresh = 'current' | 'changed' | 'gone' | 'unchecked';

/** BOP works in Eastern time, and so does the rest of the list. */
export const todayEastern = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

export async function freshen(row: Row): Promise<Fresh> {
  const today = todayEastern();
  if (row.bop_checked_at >= today) return 'current';
  const db = supabaseAdmin();
  const log = (result: string) => db.from('live_checks').insert({ result });
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  const [minute, blocked] = await Promise.all([
    db.from('live_checks').select('id', { count: 'exact', head: true }).gte('created_at', ago(60_000)),
    db.from('live_checks').select('id', { count: 'exact', head: true }).eq('result', 'blocked').gte('created_at', ago(86_400_000)),
  ]);
  if (minute.error || blocked.error || (minute.count ?? 0) >= PER_MINUTE || (blocked.count ?? 0) > 0) return 'unchecked';

  let x: Record<string, string> | undefined;
  try {
    const u = new URLSearchParams({ todo: 'query', output: 'json', inmateNumType: 'IRN', inmateNum: row.reg });
    const res = await fetch(`https://www.bop.gov/PublicInfo/execute/inmateloc?${u}`, {
      cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'Mozilla/5.0 (countime.net)' },
    });
    if (res.status === 403 || res.status === 429) { await log('blocked'); return 'unchecked'; }
    const j = (await res.json()) as { Captcha?: boolean; InmateLocator?: Record<string, string>[] };
    if (j.Captcha) { await log('blocked'); return 'unchecked'; }
    x = j.InmateLocator?.find((p) => p.inmateNum === row.reg);
  } catch {
    x = undefined;
  }
  if (!x) { await log('no_answer'); return 'unchecked'; }

  const code = x.faclCode ?? '';
  const { data: prison, error } = await db.from('prisons').select('code').eq('code', code).maybeSingle();
  if (error) return 'unchecked';
  const reason = x.releaseCode ? 'released' : ['RRM', 'CCM'].includes(x.faclType) ? 'halfway_or_home' : prison ? null : 'not_in_custody';
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(x.projRelDate ?? '');
  const update = reason
    ? { left_at: today, left_reason: reason, bop_checked_at: today }
    : {
        facility_code: code, release_label: x.projRelDate ?? '', release_date: m ? `${m[3]}-${m[1]}-${m[2]}` : null,
        ...(/^\d+$/.test(x.age ?? '') ? { age: Number(x.age) } : {}), bop_checked_at: today,
      };
  const { error: saveErr } = await db.from('inmates').update(update).eq('reg', row.reg);
  if (saveErr) return 'unchecked';
  const result: Fresh = reason ? 'gone' : code !== row.facility_code ? 'changed' : 'current';
  await log(result);
  return result;
}
