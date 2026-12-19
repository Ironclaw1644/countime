import 'server-only';
import { freshen, todayEastern } from './live-check';
import { supabaseAdmin } from './supabase-admin';

/**
 * Prisoner list reads. Visitors only ever get one random person at a time:
 * nothing here returns a list, and pages are addressed by a random id.
 *
 * Rows hold what the Bureau of Prisons' public locator shows, plus, when we're
 * confident it's the same person, sentence and broad case type from the Justice
 * Department's public announcement. Cooperation and links to the case are never
 * stored, so no page can leak them.
 */
export const CASE_LABEL = {
  drugs: 'Drugs',
  guns: 'Guns',
  fraud: 'Fraud or theft',
  violence: 'Robbery or violence',
  murder: 'Murder or attempted murder',
  sex: 'Sex offense',
  immigration: 'Immigration',
  other: 'Something else',
} as const;
export type CaseType = keyof typeof CASE_LABEL;

export type Prisoner = {
  public_id: string;
  reg: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix: string;
  age: number | null;
  sex: string | null;
  facility_code: string;
  release_label: string;
  release_date: string | null;
  race: string | null;
  sentenced_on: string | null;
  sentence_months: number | null;
  case_types: CaseType[] | null;
  bop_checked_at: string;
};

export type Prison = {
  code: string;
  name: string;
  security: string | null;
  gender: string | null;
  has_camp: boolean;
  mail_name: string;
  street: string;
  street2: string;
  city: string;
  state: string;
  zip: string;
  bop_url: string | null;
};

const COLS =
  'public_id,reg,first_name,middle_name,last_name,suffix,age,sex,facility_code,release_label,release_date,race,sentenced_on,sentence_months,case_types,bop_checked_at';

const title = (s: string) => s.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export function fullName(i: Pick<Prisoner, 'first_name' | 'middle_name' | 'last_name' | 'suffix'>): string {
  const parts = [i.first_name, i.middle_name, i.last_name].filter(Boolean).map(title);
  const suffix = i.suffix.trim();
  if (suffix) parts.push(/^(jr|sr)\.?$/i.test(suffix) ? `${title(suffix.replace('.', ''))}.` : suffix.toUpperCase());
  return parts.join(' ');
}

export function releaseText(i: Pick<Prisoner, 'release_label' | 'release_date'>): string {
  if (i.release_date) {
    return new Date(`${i.release_date}T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  return i.release_label === 'LIFE' ? 'Life sentence' : 'Not set yet';
}

export async function listPrisons(): Promise<Prison[]> {
  const { data, error } = await supabaseAdmin().from('prisons').select('*').order('name');
  if (error) throw new Error(`prisons_failed: ${error.message}`);
  return (data ?? []) as Prison[];
}

/** "About 5 years", "18 months", "Life". Null when we don't know. */
export function sentenceText(months: number | null): string | null {
  if (!months) return null;
  if (months === 9999) return 'Life';
  if (months < 24) return `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} years, ${m} month${m === 1 ? '' : 's'}` : `${y} years`;
}

/**
 * The filters, in one place: the form renders these and the pick reads them,
 * so an option can't exist without doing something.
 */
export const FILTERS = {
  age: { label: 'Age', options: { '18-29': '18 to 29', '30-39': '30 to 39', '40-49': '40 to 49', '50-59': '50 to 59', '60-120': '60 and up' } },
  race: { label: 'Race (as BOP lists it)', options: { Black: 'Black', White: 'White', Asian: 'Asian', 'American Indian': 'American Indian' } },
  sex: { label: 'Men or women', options: { Male: 'Men', Female: 'Women' } },
  security: {
    label: 'Security level',
    options: { Minimum: 'Minimum', Low: 'Low', Medium: 'Medium', High: 'High', Administrative: 'Administrative (medical, detention)' },
  },
  out: { label: 'Getting out', options: { '0-1': 'Within a year', '1-3': '1 to 3 years', '3-5': '3 to 5 years', '5-99': 'Over 5 years' } },
  sentence: {
    label: 'Sentence length',
    options: {
      '1-24': 'Up to 2 years',
      '25-60': '2 to 5 years',
      '61-120': '5 to 10 years',
      '121-240': '10 to 20 years',
      '241-9998': 'Over 20 years',
      '9999-9999': 'Life',
    },
  },
} as const;
export type FilterKey = keyof typeof FILTERS;
export const FILTER_KEYS = Object.keys(FILTERS) as FilterKey[];
export type Choices = { state: string; skip: CaseType[] } & Record<FilterKey, string>;

/** Reads filters from a form or URL, dropping anything that isn't a real option. */
export function readChoices(p: URLSearchParams | FormData): Choices {
  const one = (k: string) => String(p.get(k) ?? '');
  const out = { state: /^[A-Z]{2}$/.test(one('state')) ? one('state') : '', skip: [] } as unknown as Choices;
  for (const k of FILTER_KEYS) out[k] = one(k) in FILTERS[k].options ? one(k) : '';
  out.skip = [...new Set(p.getAll('skip').map(String))].filter((c): c is CaseType => c in CASE_LABEL);
  return out;
}

export function choicesQuery(c: Choices): string {
  const u = new URLSearchParams();
  if (c.state) u.set('state', c.state);
  for (const k of FILTER_KEYS) if (c[k]) u.set(k, c[k]);
  for (const x of c.skip) u.append('skip', x);
  return u.toString();
}

const isoYears = (n: number) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
};

const PICKS_PER_HOUR = 60;

/** One random person who fits, or why there isn't one. */
export async function pickPerson(c: Choices, not: string | null, ip_hash: string | null): Promise<{ id: string } | 'none' | 'slow_down'> {
  const db = supabaseAdmin();
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const recent = db.from('picks').select('id', { count: 'exact', head: true }).gte('created_at', since);
  const { count, error: e1 } = await (ip_hash ? recent.eq('ip_hash', ip_hash) : recent.is('ip_hash', null));
  // The cap is what stops someone from copying the whole list one pick at a time.
  if (e1 || (count ?? 0) >= PICKS_PER_HOUR) return 'slow_down';
  await db.from('picks').insert({ ip_hash });

  const range = (k: FilterKey) => (c[k] ? c[k].split('-').map(Number) : [null, null]);
  const [ageMin, ageMax] = range('age');
  const [sentMin, sentMax] = range('sentence');
  const [outMin, outMax] = range('out');
  let codes: string[] | null = null;
  if (c.security || c.state) {
    codes = (await listPrisons()).filter((p) => (!c.security || p.security === c.security) && (!c.state || p.state === c.state)).map((p) => p.code);
    if (!codes.length) return 'none';
  }
  // Check each pick with BOP right now. If they've left, or moved somewhere that
  // no longer fits the filters, pick again.
  for (let tries = 0; tries < 4; tries++) {
    const { data, error } = await db.rpc('pick_person', {
      p_age_min: ageMin,
      p_age_max: ageMax,
      p_race: c.race || null,
      p_sex: c.sex || null,
      p_codes: codes,
      p_skip: c.skip.length ? c.skip : null,
      p_sent_min: sentMin,
      p_sent_max: sentMax,
      p_out_from: outMin === null ? null : isoYears(outMin),
      p_out_to: outMax === null ? null : isoYears(outMax),
      p_not: not,
      p_count_only: false,
    });
    if (error) throw new Error(`pick_failed: ${error.message}`);
    const id = (data as { public_id: string | null }[] | null)?.[0]?.public_id;
    if (!id) return 'none';
    const { data: row } = await db.from('inmates').select('reg,facility_code,bop_checked_at').eq('public_id', id).maybeSingle();
    if (!row) continue;
    const fresh = await freshen(row as { reg: string; facility_code: string; bop_checked_at: string });
    if (fresh === 'gone') continue;
    if (fresh === 'changed' && codes) {
      const { data: now } = await db.from('inmates').select('facility_code').eq('public_id', id).maybeSingle();
      if (!now || !codes.includes((now as { facility_code: string }).facility_code)) continue;
    }
    return { id };
  }
  return 'none';
}

export async function countPeople(): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from('inmates')
    .select('reg', { count: 'exact', head: true })
    .eq('hidden', false)
    .is('left_at', null)
    .or(`release_date.is.null,release_date.gte.${isoYears(0)}`);
  if (error) throw new Error(`count_failed: ${error.message}`);
  return count ?? 0;
}

export async function getPrisoner(id: string): Promise<{ person: Prisoner; prison: Prison } | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return null;
  const db = supabaseAdmin();
  const { data } = await db
    .from('inmates')
    .select(COLS)
    .eq('public_id', id)
    .eq('hidden', false)
    .is('left_at', null)
    .or(`release_date.is.null,release_date.gte.${isoYears(0)}`)
    .maybeSingle();
  if (!data) return null;
  let person = data as Prisoner;
  // Someone coming back to a saved page gets today's prison too.
  const fresh = await freshen(person);
  if (fresh === 'gone') return null;
  if (fresh !== 'unchecked' && person.bop_checked_at < todayEastern()) {
    const { data: again } = await db.from('inmates').select(COLS).eq('public_id', id).maybeSingle();
    if (again) person = again as Prisoner;
  }
  const { data: p } = await db.from('prisons').select('*').eq('code', person.facility_code).maybeSingle();
  return p ? { person, prison: p as Prison } : null;
}
