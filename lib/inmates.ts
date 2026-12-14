import 'server-only';
import { STATE_NAME } from './facilities';
import { supabaseAdmin } from './supabase-admin';

/**
 * Inmate directory reads.
 *
 * Rows hold what the Bureau of Prisons' public locator shows, plus sentence and
 * a broad case type from the Justice Department's public announcement.
 * Cooperation and links to the case are never stored, so no page can leak them.
 */
export const CASE_LABEL = {
  drugs: 'Drugs',
  guns: 'Guns',
  fraud: 'Fraud or theft',
  violence: 'Robbery or violence',
  immigration: 'Immigration',
  other: 'Something else',
} as const;
export type CaseType = keyof typeof CASE_LABEL;

export type Inmate = {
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
  district: string;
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
  'reg,first_name,middle_name,last_name,suffix,age,sex,facility_code,release_label,release_date,race,sentenced_on,sentence_months,case_types,district,bop_checked_at';
export const PAGE_SIZE = 36;

/** State (or territory) of the federal court that sentenced someone. */
export const SENTENCED_IN: Record<string, string> = { ...STATE_NAME, GU: 'Guam', VI: 'U.S. Virgin Islands' };

const title = (s: string) =>
  s.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export function fullName(i: Pick<Inmate, 'first_name' | 'middle_name' | 'last_name' | 'suffix'>): string {
  const parts = [i.first_name, i.middle_name, i.last_name].filter(Boolean).map(title);
  const suffix = i.suffix.trim();
  if (suffix) parts.push(/^(jr|sr)\.?$/i.test(suffix) ? `${title(suffix.replace('.', ''))}.` : suffix.toUpperCase());
  return parts.join(' ');
}

export function releaseText(i: Pick<Inmate, 'release_label' | 'release_date'>): string {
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
 * The filters, in one place: the form renders these and the query reads them,
 * so an option can't exist without doing something.
 *
 * "Time served" counts from the federal sentencing date. BOP's public locator
 * doesn't show when someone was first locked up, so jail time before
 * sentencing isn't included and the label says so.
 */
export const FILTERS = {
  case: { label: 'Type of charge', options: CASE_LABEL },
  age: { label: 'Age', options: { '18-29': '18 to 29', '30-39': '30 to 39', '40-49': '40 to 49', '50-59': '50 to 59', '60-120': '60 and up' } },
  security: { label: 'Security level', options: { Minimum: 'Minimum', Low: 'Low', Medium: 'Medium', High: 'High', Administrative: 'Administrative (medical, detention)' } },
  sentence: { label: 'Sentence length', options: { '1-24': 'Up to 2 years', '25-60': '2 to 5 years', '61-120': '5 to 10 years', '121-240': '10 to 20 years', '241-9998': 'Over 20 years', '9999-9999': 'Life' } },
  served: { label: 'Time since sentencing', options: { '0-1': 'Under 1 year', '1-3': '1 to 3 years', '3-5': '3 to 5 years', '5-10': '5 to 10 years', '10-99': 'Over 10 years' } },
  out: { label: 'Getting out', options: { '0-1': 'Within a year', '1-3': '1 to 3 years', '3-5': '3 to 5 years', '5-99': 'Over 5 years' } },
  race: { label: 'Race (as BOP lists it)', options: { Black: 'Black', White: 'White', Asian: 'Asian', 'American Indian': 'American Indian' } },
  sex: { label: 'Men or women', options: { Male: 'Men', Female: 'Women' } },
} as const;
export type FilterKey = keyof typeof FILTERS;
export type InmateQuery = { name?: string; prison?: string; state?: string; from?: string; page: number } & Partial<Record<FilterKey, string>>;

const isoYears = (n: number) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
};

export async function searchInmates(q: InmateQuery, prisons: Prison[]): Promise<{ rows: Inmate[]; total: number }> {
  let query = supabaseAdmin()
    .from('inmates')
    .select(COLS, { count: 'exact' })
    .eq('hidden', false)
    .is('left_at', null)
    // Past their date: off the list that day, without waiting for a re-check.
    .or(`release_date.is.null,release_date.gte.${isoYears(0)}`);

  const pick = (k: FilterKey) => (q[k] && q[k]! in FILTERS[k].options ? q[k]! : null);
  const range = (k: FilterKey) => pick(k)?.split('-').map(Number) as [number, number] | undefined;

  const age = range('age');
  if (age) query = query.gte('age', age[0]).lte('age', age[1]);
  const sentence = range('sentence');
  if (sentence) query = query.gte('sentence_months', sentence[0]).lte('sentence_months', sentence[1]);
  const served = range('served');
  if (served) query = query.lte('sentenced_on', isoYears(-served[0])).gt('sentenced_on', isoYears(-served[1]));
  const out = range('out');
  if (out) query = query.gte('release_date', isoYears(out[0])).lt('release_date', isoYears(out[1]));
  if (pick('case')) query = query.contains('case_types', [pick('case')!]);
  if (pick('race')) query = query.eq('race', pick('race')!);
  if (pick('sex')) query = query.eq('sex', pick('sex')!);

  const security = pick('security');
  const state = q.state && /^[A-Z]{2}$/.test(q.state) ? q.state : null;
  if (security || state) {
    const codes = prisons.filter((p) => (!security || p.security === security) && (!state || p.state === state)).map((p) => p.code);
    if (codes.length === 0) return { rows: [], total: 0 };
    query = query.in('facility_code', codes);
  }
  // Each word must appear somewhere in the name; a register number also works.
  const raw = (q.name ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 8) {
    query = query.eq('reg', `${digits.slice(0, 5)}-${digits.slice(5)}`);
  } else {
    for (const w of raw.toLowerCase().replace(/[^\p{L}\s'-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 5)) {
      query = query.ilike('search_name', `%${w}%`);
    }
  }
  if (q.prison && /^[A-Z0-9]{3}$/.test(q.prison)) query = query.eq('facility_code', q.prison);
  if (q.from && q.from in SENTENCED_IN) query = query.eq('district', q.from);
  const start = (q.page - 1) * PAGE_SIZE;
  const { data, error, count } = await query
    .order('last_name')
    .order('first_name')
    .order('reg')
    .range(start, start + PAGE_SIZE - 1);
  // 416: a page number past the end. Treat as empty rather than an error.
  if (error && error.code !== 'PGRST103') throw new Error(`inmates_failed: ${error.message}`);
  return { rows: (data ?? []) as Inmate[], total: count ?? 0 };
}

export async function getInmate(reg: string): Promise<{ inmate: Inmate; prison: Prison } | null> {
  if (!/^\d{5}-\d{3}$/.test(reg)) return null;
  const db = supabaseAdmin();
  const { data } = await db
    .from('inmates')
    .select(COLS)
    .eq('reg', reg)
    .eq('hidden', false)
    .is('left_at', null)
    .or(`release_date.is.null,release_date.gte.${isoYears(0)}`)
    .maybeSingle();
  if (!data) return null;
  const inmate = data as Inmate;
  const { data: p } = await db.from('prisons').select('*').eq('code', inmate.facility_code).maybeSingle();
  return p ? { inmate, prison: p as Prison } : null;
}
