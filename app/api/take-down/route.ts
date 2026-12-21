import { PICKER_LIVE } from '@/lib/flags';
import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/supabase-admin';
import { hashIp, isValidEmail } from '@/lib/subscribers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Past this many a day from one address, requests wait for a person, so nobody can empty the list. */
const AUTO_HIDE_PER_DAY = 3;
const RELATIONSHIPS = ['self', 'family', 'attorney', 'victim', 'other'];
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: NextRequest) {
  if (!PICKER_LIVE) return NextResponse.json({ ok: false }, { status: 404 });
  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 400 });
  }
  if (str(b?.company, 10)) return NextResponse.json({ ok: true, hidden: false });
  if (!isSupabaseConfigured()) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });

  const db = supabaseAdmin();
  const id = str(b?.id, 36);
  let reg = str(b?.reg, 12).replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2');
  if (/^[0-9a-f-]{36}$/.test(id)) {
    const { data } = await db.from('inmates').select('reg').eq('public_id', id).maybeSingle();
    reg = (data as { reg: string } | null)?.reg ?? '';
  }
  if (!/^\d{5}-\d{3}$/.test(reg)) return NextResponse.json({ ok: false, error: 'bad_reg' }, { status: 400 });
  const ip_hash = hashIp(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip'));
  const since = new Date(Date.now() - 86_400_000).toISOString();
  let recent = AUTO_HIDE_PER_DAY; // no address to count by: send to review
  if (ip_hash) {
    const { count, error } = await db
      .from('inmate_removals')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ip_hash)
      .gte('created_at', since);
    if (!error) recent = count ?? 0;
  }
  const hide = recent < AUTO_HIDE_PER_DAY;

  const email = str(b.email, 254);
  const relationship = str(b.relationship, 20);
  const { error: saveErr } = await db.from('inmate_removals').insert({
    reg,
    relationship: RELATIONSHIPS.includes(relationship) ? relationship : 'other',
    email: isValidEmail(email) ? email.toLowerCase() : null,
    note: str(b.note, 2000) || null,
    ip_hash,
    auto_hidden: hide,
  });
  if (saveErr) return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  if (hide) {
    const { error } = await db.from('inmates').update({ hidden: true, hidden_reason: 'removal_request' }).eq('reg', reg);
    if (error) return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, hidden: hide });
}
