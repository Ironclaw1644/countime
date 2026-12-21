'use server';

import { PICKER_LIVE } from '@/lib/flags';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { choicesQuery, pickPerson, readChoices } from '@/lib/prisoners';
import { hashIp } from '@/lib/subscribers';

export async function pick(form: FormData) {
  if (!PICKER_LIVE) redirect('/');
  const choices = readChoices(form);
  const q = choicesQuery(choices);
  const back = (why: string) => `/prisoners?${q ? `${q}&` : ''}msg=${why}`;
  if (form.get('adult') !== 'on') redirect(back('adult'));
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip');
  const not = String(form.get('not') ?? '');
  const got = await pickPerson(choices, /^[0-9a-f-]{36}$/.test(not) ? not : null, hashIp(ip));
  redirect(typeof got === 'string' ? back(got) : `/prisoners/${got.id}${q ? `?${q}` : ''}`);
}
