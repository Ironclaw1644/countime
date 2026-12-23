/**
 * npm run verify:fsa-calc
 *
 * Asserts the release-date calculator against worked examples published by
 * the Bureau of Prisons itself, plus edge cases derived from the statute.
 * Exits non-zero on any mismatch, so a rule change that breaks the maths
 * can't ship quietly.
 *
 * Primary examples:
 *  - GCT: 87 FR 7938 (Feb. 11, 2022), "Good Conduct Time Credit Under the
 *    First Step Act", Table 1, Alternative 3 rows (the method BOP adopted).
 *    https://www.federalregister.gov/documents/2022/02/11/2022-02876/good-conduct-time-credit-under-the-first-step-act
 *  - FTC: BOP "FSA Time Credit Application Guide" handout (2026).
 *    https://www.bop.gov/inmates/fsa/docs/fsa_time_credit_handout.pdf
 *  - RDAP tiers: BOP Program Statement 5331.02 CN-3 §11.
 */
import {
  calculate,
  DEFAULT_INPUT,
  fromSearchParams,
  priorCustodyDays,
  rdapCapFor,
  toSearchParams,
  type CalcInput,
} from '../lib/fsa/calc';
import { RULES, SOURCES } from '../lib/fsa/rules';

let failures = 0;
let passes = 0;

function eq<T>(label: string, actual: T, expected: T) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    passes++;
  } else {
    failures++;
    console.error(`✗ ${label}\n    expected ${JSON.stringify(expected)}\n    actual   ${JSON.stringify(actual)}`);
  }
}

const run = (over: Partial<CalcInput>) => calculate({ ...DEFAULT_INPUT, ...over });
// BOP's handout examples "arrive" on a date: a self-surrender, where the
// sentence commences and the prison is reached on the same day.
const at = (date: string): Partial<CalcInput> => ({ sentenced: date, startMode: 'surrender', surrender: date });

// Isolate good conduct time: no credits in play.
const gctOnly = (start: string, months: number, days = 0) =>
  run({ ...at(start), years: Math.floor(months / 12), months: months % 12, days, fsaEligible: false });

// ── 1. BOP's GCT table (prison term starting Jan. 1, 2020) ────────────────
const table1: [number, number, number, string][] = [
  // months, days, total GCT, release date
  [24, 0, 108, '2021-09-14'],
  [24, 1, 108, '2021-09-15'],
  [25, 0, 112, '2021-10-11'],
  [26, 0, 116, '2021-11-04'],
  [32, 0, 143, '2022-04-10'],
  [36, 0, 162, '2022-07-22'],
  [37, 0, 166, '2022-08-18'],
];
for (const [m, d, gct, date] of table1) {
  const r = gctOnly('2020-01-01', m, d);
  eq(`GCT table: ${m} months + ${d} days → GCT`, r.gctDays, gct);
  eq(`GCT table: ${m} months + ${d} days → release`, r.statutoryRelease, date);
}

// ── 2. BOP handout, Example 1: 24 months, arrived Jan 1, 2025 ─────────────
{
  const r = run({ ...at('2025-01-01'), years: 2, risk: 'low' });
  eq('Handout ex. 1: GCT release date', r.statutoryRelease, '2026-09-14');
  eq('Handout ex. 1: FSA conditional release date', r.projectedRelease, '2026-03-23');
  eq('Handout ex. 1: credits earned', r.ftc.earnedByRelease, 175);
  eq('Handout ex. 1: all credits to supervised release (none left for RRC/HC)', r.ftc.prereleaseDate, null);
}

// ── 3. BOP handout, Example 2: 60 months, arrived Jan 1, 2025 ─────────────
{
  const r = run({ ...at('2025-01-01'), years: 5, risk: 'low' });
  eq('Handout ex. 2: full term', r.fullTerm, '2029-12-31');
  eq('Handout ex. 2: GCT days', r.gctDays, 270);
  eq('Handout ex. 2: GCT release date', r.statutoryRelease, '2029-04-05');
  eq('Handout ex. 2: conditional placement date', r.ftc.prereleaseDate, '2027-12-02');
  eq('Handout ex. 2: conditional release date', r.projectedRelease, '2028-04-05');
  eq('Handout ex. 2: credits earned', r.ftc.earnedByRelease, 490);
  eq('Handout ex. 2: credits left for RRC/HC', r.ftc.earnedByRelease - r.ftc.appliedToSupervisedRelease, 125);
}

// ── 4. BOP handout, Example 3: 60 months + § 3621(e) RDAP ─────────────────
{
  const r = run({ ...at('2025-01-01'), years: 5, risk: 'low', rdap: true, rdapMonths: 12 });
  eq('Handout ex. 3: 3621(e) RDAP release date', r.afterRdap, '2028-04-05');
  eq('Handout ex. 3: conditional placement date', r.ftc.prereleaseDate, '2027-04-01');
  eq('Handout ex. 3: FSRDAP conditional release date', r.projectedRelease, '2027-04-05');
  eq('Handout ex. 3: credits earned', r.ftc.earnedByRelease, 370);
}

// ── 5. BOP handout, 120 months, arrived Jan 1, 2025 ───────────────────────
{
  const r = run({ ...at('2025-01-01'), years: 10, risk: 'minimum' });
  eq('Handout 120 mo: full term', r.fullTerm, '2034-12-31');
  eq('Handout 120 mo: GCT days', r.gctDays, 540);
  eq('Handout 120 mo: GCT release date', r.statutoryRelease, '2033-07-09');
  eq('Handout 120 mo: conditional release date', r.projectedRelease, '2032-07-09');
  eq('Handout 120 mo: credits earned', r.ftc.earnedByRelease, 1015);
  eq('Handout 120 mo: credits left for RRC/HC', r.ftc.earnedByRelease - r.ftc.appliedToSupervisedRelease, 650);
  // The handout prints a placement date of Sept 28, 2030, but its own numbers
  // (GCT release July 9, 2033 less 1,015 credits) give Oct 2, 2030. We follow
  // the arithmetic and say so on the calculator page.
  eq('Handout 120 mo: placement (from BOP’s own credit count)', r.ftc.prereleaseDate, '2030-10-02');
}

// ── 6. Statutory edges ────────────────────────────────────────────────────
{
  const exact = gctOnly('2026-01-01', 12);
  eq('12 months exactly earns no GCT ("more than 1 year")', exact.gctDays, 0);
  eq('12 months exactly: release is the full term', exact.statutoryRelease, '2026-12-31');

  const dayOver = gctOnly('2026-01-01', 12, 1);
  eq('12 months and a day earns 54 days', dayOver.gctDays, 54);
  eq('12 months and a day: release date', dayOver.statutoryRelease, '2026-11-08');
  eq('…which is a Sunday, so § 3624(a) allows the Friday before', dayOver.releaseWeekday, '2026-11-06');

  const noGed = run({ ...at('2026-01-01'), years: 5, fsaEligible: false, diploma: false });
  eq('No diploma/GED progress: 42 days a year (28 CFR 523.20(d)(2)(ii))', noGed.gctDays, 210);

  const jail = run({ ...at('2026-01-01'), years: 5, fsaEligible: false, priorExactDays: 30 });
  eq('Jail credit shortens the full term day for day', jail.fullTerm, '2030-12-01');
  eq('Jail credit does not change GCT (it is on the sentence imposed)', jail.gctDays, 270);
}

// ── 7. Eligibility ────────────────────────────────────────────────────────
{
  const excluded = run({ ...at('2025-01-01'), years: 5, fsaEligible: false });
  eq('Excluded offense: no credits', excluded.ftc.earnedByRelease, 0);
  eq('Excluded offense: release is the GCT date', excluded.projectedRelease, '2029-04-05');

  const medium = run({ ...at('2025-01-01'), years: 5, risk: 'medium' });
  eq('Medium risk: credits not applied', medium.ftc.canApply, false);
  eq('Medium risk: release stays at the GCT date', medium.projectedRelease, '2029-04-05');
  eq('Medium risk: still earns 10 per 30 served', medium.ftc.ratePer30, 10);

  const noSr = run({ ...at('2025-01-01'), years: 5, risk: 'low', supervisedRelease: false });
  eq('No supervised release term: release stays at the GCT date', noSr.projectedRelease, '2029-04-05');
  eq('No supervised release term: every credit goes to prerelease custody', noSr.ftc.prereleaseDate, '2027-12-02');
}

// ── 8. RDAP tiers (PS 5331.02 §11) ────────────────────────────────────────
eq('RDAP cap, 30 months', rdapCapFor(30), 6);
eq('RDAP cap, 31 months', rdapCapFor(31), 9);
eq('RDAP cap, 36 months', rdapCapFor(36), 9);
eq('RDAP cap, 37 months', rdapCapFor(37), 12);
{
  const r = run({ ...at('2026-01-01'), years: 2, months: 6, rdap: true, rdapMonths: 12, fsaEligible: false });
  eq('RDAP request above the tier is capped', r.rdapMonthsApplied, 6);
}

// ── 9. Second Chance Act ──────────────────────────────────────────────────
{
  const r = run({ ...at('2025-01-01'), years: 5, risk: 'low', scaMonths: 6 });
  eq('SCA months stack on the FTC placement date', r.earliestPrerelease, '2027-06-02');
  eq('Home confinement cap: shorter of 10% of term or 6 months', r.sca.homeConfinementCapDays, 182);
}

// ── 10. Numbers match their sources ───────────────────────────────────────
eq('54 days a year (§ 3624(b)(1))', RULES.gctDaysPerYear, 54);
eq('10 days per 30 (§ 3632(d)(4)(A)(i))', RULES.ftcBaseDaysPer30, 10);
eq('+5 per 30 for minimum/low (§ 3632(d)(4)(A)(ii))', RULES.ftcBonusDaysPer30, 5);
eq('12 months to supervised release (§ 3624(g)(3))', RULES.ftcMaxTowardSupervisedReleaseDays, 365);
eq('SCA ceiling 12 months (§ 3624(c)(1))', RULES.scaMaxMonths, 12);
eq('RDAP ceiling one year (§ 3621(e)(2)(B))', RULES.rdapMaxMonths, 12);
for (const s of Object.values(SOURCES)) {
  eq(`Source ${s.id} has an https URL and a quote`, /^https:\/\//.test(s.url) && s.quote.length > 40, true);
}

// ── 11. Shareable URLs round-trip ─────────────────────────────────────────
{
  const input: CalcInput = { ...DEFAULT_INPUT, ...at('2027-02-15'), priorYears: 1, priorMonths: 3, rule: 'old', years: 3, months: 4, risk: 'minimum', rdap: true, scaMonths: 3 };
  eq('URL params round-trip', fromSearchParams(toSearchParams(input)), input);
  eq('Garbage params fall back to safe values', fromSearchParams(new URLSearchParams('y=abc&s=nope&r=evil')).risk, DEFAULT_INPUT.risk);
}

// ── 12. Time locked up before sentencing, in years/months/days ────────────
// Counted back from the sentencing date on the calendar, not in 30-day months.
eq('1 year before June 15, 2026 is 365 days', priorCustodyDays('2026-06-15', 1, 0, 0), 365);
eq('1 year before June 15, 2024 crosses Feb 29: 366 days', priorCustodyDays('2024-06-15', 1, 0, 0), 366);
eq('1 month before Mar 31, 2026 lands on Feb 28: 31 days', priorCustodyDays('2026-03-31', 0, 1, 0), 31);
eq('6 months 10 days before June 15, 2026 (Dec 5, 2025): 192 days', priorCustodyDays('2026-06-15', 0, 6, 10), 192);
eq('Nothing entered: 0 days', priorCustodyDays('2026-06-15', 0, 0, 0), 0);
{
  // Held 1 year 6 months (Jul 1, 2024 → Jan 1, 2026 = 549 days), sentenced
  // and remanded Jan 1, 2026 to 5 years.
  const r = run({ sentenced: '2026-01-01', startMode: 'custody', arrived: '2026-01-01', years: 5, priorYears: 1, priorMonths: 6, fsaEligible: false });
  eq('Prior custody 1y 6m before Jan 1, 2026 = 549 days', r.priorCustodyDays, 549);
  eq('Prior custody comes off the full term day for day', r.fullTerm, '2029-06-30');
  eq('Prior custody does not change GCT (it is on the sentence imposed)', r.gctDays, 270);
  const exact = run({ sentenced: '2026-01-01', startMode: 'custody', arrived: '2026-01-01', years: 5, priorYears: 1, priorMonths: 6, priorExactDays: 500, fsaEligible: false });
  eq('An exact day count from BOP overrides years/months/days', exact.priorCustodyDays, 500);
}

// ── 13. The Sept. 30, 2026 rule: credits from when the sentence commences ─
{
  // Remanded at sentencing Jan 1, 2025; reached the prison Mar 2 (60 days).
  const base: Partial<CalcInput> = { sentenced: '2025-01-01', startMode: 'custody', arrived: '2025-03-02', years: 5, risk: 'low' };
  const nu = run({ ...base, rule: 'new' });
  eq('New rule: sentence commences at sentencing when remanded', nu.commenced, '2025-01-01');
  eq('New rule: earning starts at commencement', nu.earningFrom, '2025-01-01');
  // Two periods at 10 on the way, seven at 10 counted from arrival (the
  // assessments happen at the prison), then 15. On day 1,075 that is 35
  // periods: 9×10 + 26×15 = 480, and 1,075 + 480 = the 1,555 days to the GCT date.
  eq('New rule: placement with transit at 10', nu.ftc.prereleaseDate, '2027-12-12');
  eq('New rule: same release as handout ex. 2', nu.projectedRelease, '2028-04-05');

  const old = run({ ...base, rule: 'old' });
  eq('Old rule: earning starts on arrival', old.earningFrom, '2025-03-02');
  // 34 periods reached on day 1,080 (60 + 30×34): 1,080 + 475 credits = 1,555
  // days to the GCT date, 5 days later than the new rule's day 1,075.
  eq('Old rule: placement date', old.ftc.prereleaseDate, '2027-12-17');
  eq('Old rule: credits by placement', old.ftc.earnedByRelease, 475);
  eq('Old rule: supervised release unchanged (12-month cap reached either way)', old.projectedRelease, '2028-04-05');
  eq('Comparison: new rule gain', nu.compare?.newRuleGainDays, 5);
  eq('Comparison names the other rule', nu.compare?.rule, 'old');

  const assumed = run({ sentenced: '2026-11-02', startMode: 'custody', arrived: '' });
  eq('No arrival date: BOP’s 66-day average transit is assumed', assumed.arrival, '2027-01-07');
  eq('…and flagged as assumed', assumed.arrivalAssumed, true);

  const surrender = run({ ...at('2025-01-01'), years: 5, risk: 'low' });
  eq('Self-surrender: nothing to compare, both rules start the same day', surrender.compare, null);
  eq('Rule effective date (91 FR 55740)', RULES.ftcRuleEffective, '2026-09-30');
}

// ── 13b. Transit earns 10 and doesn't use up the seven periods at prison ──
// BOP's handout: "Within the first 28 days" of arrival for the first
// assessment, the second 180 days later, and 15 only after that.
{
  const c = (over: Partial<CalcInput>) => run({ startMode: 'custody', sentenced: '2025-01-01', arrived: '2025-07-01', years: 10, risk: 'low', ...over });
  const low = c({});
  const days = (Date.parse(low.ftc.prereleaseDate!) - Date.parse('2025-01-01')) / 86_400_000;
  const n = Math.floor(days / 30);
  // Jan 1 → Jul 1 is 181 days = 6 whole periods on the way, plus 7 at the prison.
  eq('181 days on the way: 13 periods at 10, the rest at 15', low.ftc.earnedByRelease, 13 * 10 + (n - 13) * 15);
  const med = c({ risk: 'medium' });
  eq('Medium: 10 for every period, never 15', med.ftc.earnedByRelease % 10, 0);
  eq('Medium: not applied', med.ftc.canApply, false);
  eq('High: not applied', c({ risk: 'high' }).ftc.canApply, false);
}

// ── 14. Links shared before round 2 still open ────────────────────────────
{
  const legacy = fromSearchParams(new URLSearchParams('s=2025-01-01&y=5&jc=30'));
  eq('Old link: start date read as a self-surrender', [legacy.startMode, legacy.surrender, legacy.sentenced], ['surrender', '2025-01-01', '2025-01-01']);
  eq('Old link: jail credit read as exact days', legacy.priorExactDays, 30);
}

// ── 15. Sentences older than the First Step Act (28 CFR 523.42(b)(1)) ─────
{
  const old = run({ ...at('2016-06-15'), years: 15, risk: 'low' });
  eq('2016 sentence: the sentencing year is kept', old.commenced, '2016-06-15');
  eq('2016 sentence: full term', old.fullTerm, '2031-06-14');
  eq('2016 sentence: credits start Dec 21, 2018', [old.earningFrom, old.earningFromAct], ['2018-12-21', true]);
  // Count by hand from the Act: n whole 30-day periods, 7 at 10 and the rest at 15.
  const D = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000;
  const n = Math.floor((D(old.ftc.prereleaseDate!) - D('2018-12-21')) / 30);
  eq('2016 sentence: credits = 7×10 + (n−7)×15 from the Act', old.ftc.earnedByRelease, 70 + (n - 7) * 15);
  eq('2016 sentence: days served + credits reach the release date', D(old.ftc.prereleaseDate!) + old.ftc.earnedByRelease >= D(old.afterRdap), true);
  const inside = run({ sentenced: '2016-06-15', startMode: 'custody', arrived: '', years: 15 });
  eq('In prison before the Act: both credit rules agree, nothing to compare', inside.compare, null);
  const after = run({ sentenced: '2018-12-21', startMode: 'custody', arrived: '2018-12-21', years: 5 });
  eq('Sentenced the day of the Act: not treated as older', after.earningFromAct, false);
  const straddle = run({ sentenced: '2018-11-21', startMode: 'custody', arrived: '2019-02-19', years: 10 });
  eq('Sentenced before, arrived after: new rule earns from the Act', straddle.earningFrom, '2018-12-21');
  eq('…old rule from arrival', run({ sentenced: '2018-11-21', startMode: 'custody', arrived: '2019-02-19', years: 10, rule: 'old' }).earningFrom, '2019-02-19');
  const done = run({ ...at('2010-01-01'), years: 5 });
  eq('Finished before the Act: no credits', [done.ftc.earnedByRelease, done.projectedRelease], [0, done.statutoryRelease]);
  eq('1995 sentence keeps its date', run({ ...at('1995-03-10'), years: 40 }).commenced, '1995-03-10');
}

// ── 16. Sentences typed in months, long terms, missing report date ────────
{
  const strip = (r: ReturnType<typeof run>) => [r.fullTerm, r.gctDays, r.projectedRelease, r.ftc.prereleaseDate, r.sentenceMonths];
  for (const [m, y, mo] of [[120, 10, 0], [18, 1, 6], [360, 30, 0], [97, 8, 1]] as const)
    eq(`${m} months = ${y} years ${mo} months`, strip(run({ ...at('2025-01-01'), years: 0, months: m })), strip(run({ ...at('2025-01-01'), years: y, months: mo })));
  eq('75 years is kept', run({ ...at('2025-01-01'), years: 75 }).input.years, 75);
  eq('18 months held before sentencing', run({ priorMonths: 18 }).priorCustodyDays, run({ priorYears: 1, priorMonths: 6 }).priorCustodyDays);
  const none = run({ sentenced: '2016-06-15', startMode: 'surrender', surrender: '' });
  eq('No report date: starts on the sentencing date, not in the future', none.commenced, '2016-06-15');
  const url: CalcInput = { ...DEFAULT_INPUT, sentenced: '2009-04-02', startMode: 'surrender', years: 0, months: 240 };
  eq('Old date and months survive a shared link', fromSearchParams(toSearchParams(url)), url);
}

console.log(`\nverify:fsa-calc — ${passes} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
