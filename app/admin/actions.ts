'use server';

import { PICKER_LIVE } from '@/lib/flags';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { isAdmin, signIn, signOut } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export async function login(form: FormData) {
  if (!PICKER_LIVE) redirect('/');
  const result = await signIn(String(form.get('password') ?? ''));
  redirect(result === 'ok' ? '/admin' : `/admin?e=${result}`);
}

export async function logout() {
  await signOut();
  redirect('/admin');
}

/** Hide or restore one person, and close any open takedown requests for them. */
export async function setHidden(form: FormData) {
  if (!PICKER_LIVE) redirect('/');
  if (!(await isAdmin())) redirect('/admin');
  const reg = text(form, 'reg');
  const hide = text(form, 'hide') === '1';
  if (!/^\d{5}-\d{3}$/.test(reg)) redirect('/admin');
  const db = supabaseAdmin();
  const { error } = await db.from('inmates').update({ hidden: hide, hidden_reason: hide ? 'admin' : null }).eq('reg', reg);
  if (error) throw new Error(`hide_failed: ${error.message}`);
  const { error: e2 } = await db
    .from('inmate_removals').update({ reviewed_at: new Date().toISOString() }).eq('reg', reg).is('reviewed_at', null);
  if (e2) throw new Error(`review_failed: ${e2.message}`);
  revalidatePath('/admin');
}
