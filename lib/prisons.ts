import prisonsJson from '@/data/prisons.json';
import mailJson from '@/data/mail.json';
import { getAllFacilities, isClosed } from './facilities';
import { distanceMiles } from './geo';
import type { Gender, SecurityLevel } from '@/types/facility';

/**
 * The main prisons, built from BOP's own records by scripts/build-prisons.py.
 * Camps, medical centers and holding facilities live in lib/facilities.ts.
 */
export interface Prison {
  id: string;
  code: string;
  name: string;
  type: string;
  security: SecurityLevel;
  gender: Gender;
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  phone: string;
  bopUrl: string;
  population?: number;
  populationAsOf?: string;
  /** BOP code of the complex it sits in, when it shares a site with other prisons */
  complex?: string;
  complexName?: string;
  /** Page id of the camp next door */
  campId?: string;
  notice?: { label: string; date: string; text: string; sourceUrl: string; sourceName: string };
}

export interface MailAddress {
  lines: string[];
  label?: string;
  /** A second population at the same prison with its own address */
  also?: { label: string; lines: string[] };
  /** BOP lists only the main prison's address; the camp has none of its own */
  shared?: boolean;
}

const PRISONS = prisonsJson as Prison[];
const MAIL = mailJson as Record<string, MailAddress>;

export const getAllPrisons = (): Prison[] => PRISONS;
export const getPrisonById = (id: string): Prison | undefined => PRISONS.find((p) => p.id === id);
export const getMailFor = (id: string): MailAddress | undefined => MAIL[id];

/** The main prison a camp page belongs to, matched on BOP's institution code. */
export function prisonForBopUrl(bopUrl: string): Prison | undefined {
  const code = /\/institutions\/([a-z0-9]+)\//.exec(bopUrl)?.[1]?.toUpperCase();
  return PRISONS.find((p) => p.code === code);
}

export const SECURITY_WORD: Record<SecurityLevel, string> = {
  MINIMUM: 'Minimum',
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  ADMIN: 'Administrative',
};

export const WHO: Record<Gender, string> = { MALE: 'men', FEMALE: 'women', COED: 'men and women' };

/** "Medium-security federal prison for men" */
export function describePrison(p: Prison): string {
  const level = p.security === 'ADMIN' ? 'Administrative-security' : `${SECURITY_WORD[p.security]}-security`;
  return `${level} federal prison for ${WHO[p.gender]}`;
}

export interface PlaceLink {
  id: string;
  name: string;
  detail: string;
  miles?: number;
}

const asLink = (p: Prison): PlaceLink => ({
  id: p.id,
  name: p.name,
  detail: `${SECURITY_WORD[p.security]} · ${p.city}, ${p.state}`,
});

/** Other prisons on the same grounds, and the camp. */
export function sameSite(p: Prison): PlaceLink[] {
  const out = p.complex ? PRISONS.filter((x) => x.complex === p.complex && x.id !== p.id).map(asLink) : [];
  // Every camp and medical center on the grounds shares the complex's city and sits within a couple of miles.
  for (const f of getAllFacilities()) {
    if (isClosed(f)) continue;
    const near = p.complex && distanceMiles(p, f) < 3;
    if (f.id === p.campId || near) {
      out.push({ id: f.id, name: f.name, detail: `${SECURITY_WORD[f.securityLevel]} · ${f.city}, ${f.state}` });
    }
  }
  return out;
}

export function nearbyPrisons(p: Prison, skip: string[]): PlaceLink[] {
  return PRISONS.filter((x) => x.id !== p.id && !skip.includes(x.id))
    .map((x) => ({ ...asLink(x), miles: distanceMiles(p, x) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, 5);
}
