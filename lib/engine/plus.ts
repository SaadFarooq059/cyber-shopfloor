/**
 * Module C — Cyber Essentials Plus (SPEC §17). Pure functions, no React, so they can be unit tested.
 *
 * The sample is real: the assessor groups the in-scope devices by type and operating system (plus cloud services as
 * their own group) and picks at random from every group, more from bigger groups (content/plus.json → sampling).
 * The randomness is seeded, and the seed is shown as a sample code that replays the same sample.
 *
 * Results follow device state: a check linked to a Module B finding fails while that finding is unfixed or fixed
 * "ineffectively" (if Module B wasn't played, the company model's default state applies). A weakness affects some
 * or all of a device type's units (a "Finance PCs (x3)" asset is three units), chosen once per company, so a sample
 * can miss it: weaknesses on devices that weren't sampled are not found on the day.
 */
import type { Company, PlusCloud, PlusDevice, PlusService, PlusUpdate } from '@/lib/schema/company';
import type { PlusContent } from '@/lib/schema/modules';
import type { Fixes } from './essentials';

export const PLUS_TESTS = ['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'] as const;
export type PlusTestId = (typeof PLUS_TESTS)[number];
export const DEVICE_TESTS: PlusTestId[] = ['CEP-02', 'CEP-03', 'CEP-05'];
export type Result = 'pass' | 'fail';
export type MalwareOutcome = 'blocked' | 'delivered' | 'opened';

export type PlusSheet = { rows: Record<string, { action: string; owner: string; date: string }>; note: string };

/** Saved Module C progress for one company. */
export type PlusProgress = {
  /** Seeds the assessor's random samples (shown as the sample code); set when the assessment starts. */
  seed?: number;
  /** Legacy: the sample used to be saved; it is now always worked out from the seed. */
  sample?: string[];
  /** C1 answers: question id → choice id. */
  c1: Record<string, string>;
  /** C2 learner judgements: item key → pass/fail. */
  judgements: Record<string, Result>;
  /** C2 tests the learner has checked their answers for. */
  checked: Partial<Record<PlusTestId, true>>;
  /** C3 chosen fix per failed test. */
  retest: Partial<Record<PlusTestId, string>>;
  retestDone?: boolean;
  sheet?: PlusSheet;
  /** Results report: owner and target date per weakness or action (keyed by row id). */
  reportEdits?: Record<string, { owner?: string; date?: string }>;
};

export { emptyPlusProgress } from './shapes';

// ---------- Random sample ----------

/** Small seeded PRNG (mulberry32): the same seed always gives the same sample. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable number from text (FNV-1a), for choices that must not depend on the sample. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

// Sample codes: 6 characters of Crockford base32 (no I, L, O or U), so a trainer can read one out and type it in.
const CODE = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const SEED_LIMIT = 2 ** 30;
export function sampleCode(seed: number): string {
  let n = seed % SEED_LIMIT;
  let out = '';
  for (let i = 0; i < 6; i++) {
    out = CODE[n % 32] + out;
    n = Math.floor(n / 32);
  }
  return out;
}
/** Reads a sample code (case and look-alike letters forgiven). Null if it isn't one. */
export function parseSampleCode(code: string): number | null {
  const c = code.trim().toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(c)) return null;
  return [...c].reduce((n, ch) => n * 32 + CODE.indexOf(ch), 0);
}
export const randomSeed = () => Math.floor(Math.random() * SEED_LIMIT);

export type DeviceKind = 'desktop' | 'laptop' | 'tablet' | 'handheld' | 'phone' | 'server';
export type Unit = {
  key: string;
  kind: 'device' | 'cloud';
  /** Plus device id, or Plus cloud id. */
  deviceId: string;
  assetId: string;
  n: number;
  of: number;
  label: string;
  /** Sampling group: type and operating system ("Windows 11 desktops"), or "Cloud services". */
  group: string;
};

const KIND_WORDS: { re: RegExp; kind: DeviceKind }[] = [
  { re: /laptop|notebook/i, kind: 'laptop' },
  { re: /server/i, kind: 'server' },
  { re: /tablet|ipad/i, kind: 'tablet' },
  { re: /handheld|scanner/i, kind: 'handheld' },
  { re: /phone|mobile/i, kind: 'phone' },
];
const PLURAL: Record<DeviceKind, string> = { desktop: 'desktops', laptop: 'laptops', tablet: 'tablets', handheld: 'handhelds', phone: 'phones', server: 'servers' };
const DEFAULT_OS: Record<DeviceKind, string> = { desktop: 'Windows 11', laptop: 'Windows 11', server: 'Windows Server', tablet: 'Android', handheld: 'Android', phone: 'Android' };

/** Type and operating system of a Plus device: its own, else worked out from the asset's name and category. */
export function deviceGroup(company: Company, d: PlusDevice): { kind: DeviceKind; os: string; label: string } {
  const a = company.assets.find((x) => x.id === d.assetId);
  const kind: DeviceKind = d.kind ?? KIND_WORDS.find((w) => w.re.test(a?.name ?? ''))?.kind ?? (a?.category === 'Mobile' ? 'tablet' : 'desktop');
  const os = d.os ?? DEFAULT_OS[kind];
  return { kind, os, label: `${os} ${PLURAL[kind]}` };
}

export const CLOUD_GROUP = 'Cloud services';

/** Every in-scope end-user device unit and cloud service the assessor could pick, with its group. */
export function units(company: Company): Unit[] {
  const plus = company.plus;
  if (!plus) return [];
  const devices = plus.devices.flatMap((d) => {
    const name = (company.assets.find((a) => a.id === d.assetId)?.name ?? d.assetId).replace(/\s*\(x\d+\)\s*$/i, '');
    const group = deviceGroup(company, d).label;
    return Array.from({ length: d.units }, (_, i): Unit => ({
      key: `${d.id}#${i + 1}`,
      kind: 'device',
      deviceId: d.id,
      assetId: d.assetId,
      n: i + 1,
      of: d.units,
      label: d.units > 1 ? `${name} · unit ${i + 1} of ${d.units}` : name,
      group,
    }));
  });
  const cloud = plus.cloud.map((c): Unit => ({ key: `cloud:${c.id}`, kind: 'cloud', deviceId: c.id, assetId: c.assetId, n: 1, of: 1, label: company.assets.find((a) => a.id === c.assetId)?.name ?? c.assetId, group: CLOUD_GROUP }));
  return [...devices, ...cloud];
}

export type SampleTable = PlusContent['sampling']['table'];
/** Default sizes (content/plus.json overrides): 1 → 1, 2–5 → 2, 6–19 → 3, 20–60 → 4, more → 5. */
export const DEFAULT_TABLE: SampleTable = [
  { upTo: 1, sample: 1 },
  { upTo: 5, sample: 2 },
  { upTo: 19, sample: 3 },
  { upTo: 60, sample: 4 },
  { upTo: 100000, sample: 5 },
];
export const groupSampleSize = (count: number, table: SampleTable = DEFAULT_TABLE) => Math.min(count, (table.find((r) => count <= r.upTo) ?? table[table.length - 1]!).sample);

export type Group = { label: string; units: Unit[]; size: number };
export function groups(company: Company, table: SampleTable = DEFAULT_TABLE): Group[] {
  const by = new Map<string, Unit[]>();
  for (const u of units(company)) by.set(u.group, [...(by.get(u.group) ?? []), u]);
  return [...by].map(([label, list]) => ({ label, units: list, size: groupSampleSize(list.length, table) }));
}

/** How many units the assessor samples in total. */
export function sampleSize(company: Company, table: SampleTable = DEFAULT_TABLE): number {
  return groups(company, table).reduce((n, g) => n + g.size, 0);
}

/** Picks `size` different units of a group at random, avoiding `exclude` while others are left. */
function pick(list: Unit[], size: number, r: () => number, exclude: Set<string> = new Set()): Unit[] {
  const fresh = list.filter((u) => !exclude.has(u.key));
  const pool = fresh.length >= size ? fresh : [...fresh, ...list.filter((u) => exclude.has(u.key))];
  return pool.map((u) => ({ u, k: r() })).sort((a, b) => a.k - b.k).slice(0, size).map((x) => x.u);
}

export type SampleEntry = { key: string; group: string; groupCount: number; groupPicked: number; reason: string };

/** The assessor's sample for a seed: a random pick from every group. Same seed, same sample. */
export function drawSample(company: Company, seed: number, table: SampleTable = DEFAULT_TABLE, exclude: string[] = []): SampleEntry[] {
  const r = rng(seed);
  const ex = new Set(exclude);
  const order = new Map(units(company).map((u, i) => [u.key, i]));
  return groups(company, table)
    .flatMap((g) =>
      pick(g.units, g.size, r, ex).map((u) => ({
        key: u.key,
        group: g.label,
        groupCount: g.units.length,
        groupPicked: g.size,
        reason:
          g.units.length === 1
            ? `The only one of its kind (${g.label}), so it is always tested.`
            : `Chosen at random: 1 of ${g.units.length} ${g.label}${g.size > 1 ? ` (${g.size} picked from this group)` : ''}.`,
      })),
    )
    .sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
}

/** The keys of the assessor's sample for a seed. */
export const assessmentSample = (company: Company, seed: number, table: SampleTable = DEFAULT_TABLE): string[] => drawSample(company, seed, table).map((e) => e.key);

// ---------- Results ----------

type Check = { finding?: string; defaultResult?: Result };

/** Whether Module B has been played for this company (any fix chosen). */
export function moduleBPlayed(fixes: Fixes): boolean {
  return Object.keys(fixes).length > 0;
}

/** Pass/fail for one check, from Module B fixes (or the model's default state). */
export function checkResult(company: Company, check: Check, fixes: Fixes): Result {
  if (!check.finding) return check.defaultResult ?? 'pass';
  if (!moduleBPlayed(fixes)) return check.defaultResult ?? 'fail';
  const [assetId, findingId] = check.finding.split('/');
  const finding = company.assets.find((a) => a.id === assetId)?.findings.find((f) => f.id === findingId);
  const option = finding?.fixOptions.find((o) => o.id === fixes[check.finding as string]);
  return option && option.verdict !== 'ineffective' ? 'pass' : 'fail';
}

/** The CE Plus patching rule: high-risk or critical (CVSS 7.0+, or vendor-rated high/critical) and available for more than 14 days, or unsupported. */
export function breaksPatchRule(u: PlusUpdate): boolean {
  if (u.unsupported) return true;
  const serious = u.cvss >= 7 || u.vendorRating === 'high' || u.vendorRating === 'critical';
  return serious && u.daysAvailable > 14;
}

export type Evidence =
  | { kind: 'scan'; seen: string }
  | { kind: 'patch'; updates: PlusUpdate[] }
  | { kind: 'malware'; email: MalwareOutcome; browser: MalwareOutcome }
  | { kind: 'mfa'; normal: boolean; admin: boolean }
  | { kind: 'separation'; task: string; seen: string };

export type PlusItem = {
  key: string;
  test: PlusTestId;
  label: string;
  assetId?: string;
  unitKey?: string;
  deviceId?: string;
  result: Result;
  evidence: Evidence;
  /** Why the result is what it is, in plain words (shown after the learner checks their answer). */
  reason: string;
  /** Module B finding behind a fail, if any. */
  finding?: string;
};

const assetName = (company: Company, id?: string) => company.assets.find((a) => a.id === id)?.name ?? id ?? '';
const RATING = { low: 'low', medium: 'medium', high: 'high', critical: 'critical' } as const;

function serviceItem(company: Company, s: PlusService, fixes: Fixes, fixed?: UnitFixes): PlusItem {
  const result = fixed?.['CEP-01'] === 'all' ? 'pass' : checkResult(company, s, fixes);
  return {
    key: `CEP-01:${s.id}`,
    test: 'CEP-01',
    label: s.name,
    assetId: s.assetId,
    result,
    evidence: { kind: 'scan', seen: result === 'fail' ? (s.seenFail ?? s.seenPass) : s.seenPass },
    reason:
      result === 'fail'
        ? 'Fail: an admin or remote login that anyone on the internet can reach is exactly what the external scan looks for. Close it, or limit it to approved addresses.'
        : 'Pass: nothing here is reachable that shouldn’t be.',
    finding: result === 'fail' ? s.finding : undefined,
  };
}

function patchReason(updates: PlusUpdate[]): string {
  const bad = updates.filter(breaksPatchRule);
  if (bad.length) {
    const u = bad[0] as PlusUpdate;
    return u.unsupported
      ? `Fail: “${u.title}”. Unsupported software gets no fixes at all, so it can never meet the 14-day rule.`
      : `Fail: “${u.title}” is rated ${RATING[u.vendorRating]} (CVSS ${u.cvss.toFixed(1)}) and has been available for ${u.daysAvailable} days, more than 14.`;
  }
  const recent = updates.find((u) => (u.cvss >= 7 || u.vendorRating === 'high' || u.vendorRating === 'critical') && u.daysAvailable <= 14);
  return `Pass: nothing rated high or critical (CVSS 7.0 or more) has been waiting more than 14 days.${recent ? ` “${recent.title}” is serious but only ${recent.daysAvailable} days old, so it’s still inside the limit.` : ''} Lower-rated updates don’t fail the test on their own.`;
}

type CheckName = 'patching' | 'malware' | 'separation';
const CHECK_TEST: Record<CheckName, PlusTestId> = { patching: 'CEP-02', malware: 'CEP-03', separation: 'CEP-05' };

/** Units fixed in C3 on top of Module B, per test: every unit ('all'), or just these unit keys. */
export type UnitFixes = Partial<Record<PlusTestId, 'all' | Set<string>>>;
const isFixed = (fixed: UnitFixes | undefined, test: PlusTestId, key: string) => {
  const f = fixed?.[test];
  return f === 'all' || !!f?.has(key);
};

/**
 * Which units of a device type carry a weakness while its check fails. Missing updates and switched-off malware
 * protection affect about half the units by default; admin rights affect them all (a company model can say how
 * many). Which ones is fixed per company, never by the sample, so the sample can miss them.
 */
export function affectedUnits(company: Company, d: PlusDevice, check: CheckName, fixes: Fixes): Set<number> {
  if (checkResult(company, d[check], fixes) === 'pass') return new Set();
  const n = Math.min(d.units, d[check].affectedUnits ?? (check === 'separation' || d.units <= 1 ? d.units : Math.ceil(d.units / 2)));
  const r = rng(hashText(`${company.id}|${d.id}|${check}`));
  const order = Array.from({ length: d.units }, (_, i) => ({ i: i + 1, k: r() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.i);
  return new Set(order.slice(0, n));
}

function deviceItems(company: Company, d: PlusDevice, unit: Unit, fixes: Fixes, fixed?: UnitFixes): PlusItem[] {
  const state = (c: CheckName): Result => (affectedUnits(company, d, c, fixes).has(unit.n) && !isFixed(fixed, CHECK_TEST[c], unit.key) ? 'fail' : 'pass');
  const p = state('patching');
  const updates = p === 'fail' ? d.patching.updates : d.patching.updates.filter((u) => !breaksPatchRule(u));
  const m = state('malware');
  const s = state('separation');
  const email: MalwareOutcome = m === 'fail' ? d.malware.emailOnFail : 'delivered';
  const browser: MalwareOutcome = m === 'fail' ? d.malware.browserOnFail : 'blocked';
  const base = { label: unit.label, assetId: d.assetId, unitKey: unit.key, deviceId: d.id };
  return [
    {
      ...base,
      key: `CEP-02:${unit.key}`,
      test: 'CEP-02',
      result: updates.some(breaksPatchRule) ? 'fail' : 'pass',
      evidence: { kind: 'patch', updates },
      reason: patchReason(updates),
      finding: p === 'fail' ? d.patching.finding : undefined,
    },
    {
      ...base,
      key: `CEP-03:${unit.key}`,
      test: 'CEP-03',
      result: email === 'opened' || browser === 'opened' ? 'fail' : 'pass',
      evidence: { kind: 'malware', email, browser },
      reason:
        email === 'opened' || browser === 'opened'
          ? 'Fail: a harmless test file opened with nothing stopping it or warning the user. Protection must block it, or stop it opening.'
          : 'Pass: every test file was blocked, or arrived but was stopped when the user tried to open it.',
      finding: m === 'fail' ? d.malware.finding : undefined,
    },
    {
      ...base,
      key: `CEP-05:${unit.key}`,
      test: 'CEP-05',
      result: s,
      evidence: { kind: 'separation', task: d.separation.task, seen: s === 'fail' ? d.separation.seenFail : d.separation.seenPass },
      reason:
        s === 'fail'
          ? 'Fail: an everyday account could make an admin change. Admin tasks must need separate admin credentials.'
          : 'Pass: the admin task needed a separate admin account, so everyday work can’t change the system by accident or for an attacker.',
      finding: s === 'fail' ? d.separation.finding : undefined,
    },
  ];
}

function cloudItem(company: Company, c: PlusCloud, fixes: Fixes, fixed?: UnitFixes): PlusItem {
  const r = isFixed(fixed, 'CEP-04', `cloud:${c.id}`) ? 'pass' : checkResult(company, c, fixes);
  const normal = r === 'fail' ? c.normalPromptedOnFail : true;
  const admin = r === 'fail' ? c.adminPromptedOnFail : true;
  return {
    key: `CEP-04:${c.id}`,
    test: 'CEP-04',
    label: assetName(company, c.assetId),
    assetId: c.assetId,
    unitKey: `cloud:${c.id}`,
    result: normal && admin ? 'pass' : 'fail',
    evidence: { kind: 'mfa', normal, admin },
    reason:
      normal && admin
        ? 'Pass: both the normal and the admin account were asked for a second factor from a browser the service hadn’t seen before.'
        : `Fail: the ${!normal && !admin ? 'normal and admin accounts' : !normal ? 'normal account' : 'admin account'} signed in from an untrusted browser without being asked for MFA. MFA is needed on every account, where the service offers it.`,
    finding: r === 'fail' ? c.finding : undefined,
  };
}

/**
 * Everything the assessor checks for one test, given the sample: the external scan covers every service on the
 * internet address; MFA is checked on the sampled cloud services; the device tests on the sampled device units.
 */
export function itemsForTest(company: Company, test: PlusTestId, sample: string[], fixes: Fixes, fixed?: UnitFixes): PlusItem[] {
  const plus = company.plus;
  if (!plus) return [];
  if (test === 'CEP-01') return plus.services.map((s) => serviceItem(company, s, fixes, fixed));
  if (test === 'CEP-04') return plus.cloud.filter((c) => sample.includes(`cloud:${c.id}`)).map((c) => cloudItem(company, c, fixes, fixed));
  const all = units(company);
  return sample.flatMap((key) => {
    const unit = all.find((u) => u.key === key && u.kind === 'device');
    const device = unit && plus.devices.find((d) => d.id === unit.deviceId);
    return unit && device ? deviceItems(company, device, unit, fixes, fixed).filter((i) => i.test === test) : [];
  });
}

export function testResult(items: PlusItem[]): Result {
  return items.some((i) => i.result === 'fail') ? 'fail' : 'pass';
}

const SAMPLED_TESTS: PlusTestId[] = ['CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'];

/** Units (devices and cloud services) that would fail at least one sampled test right now. */
export function failingUnits(company: Company, fixes: Fixes, tests: PlusTestId[] = SAMPLED_TESTS, fixed?: UnitFixes): string[] {
  return units(company)
    .filter((u) => tests.some((t) => itemsForTest(company, t, [u.key], fixes, fixed).some((i) => i.result === 'fail')))
    .map((u) => u.key);
}

export type HiddenWeakness = { key: string; label: string; assetId: string; group: string; items: PlusItem[] };

/** Weaknesses on units that weren't tested: not found on the day, but still a risk (and a retest could find them). */
export function hiddenWeaknesses(company: Company, fixes: Fixes, tested: string[], fixed?: UnitFixes): HiddenWeakness[] {
  const seen = new Set(tested);
  return units(company)
    .filter((u) => !seen.has(u.key))
    .map((u) => ({ key: u.key, label: u.label, assetId: u.assetId, group: u.group, items: SAMPLED_TESTS.flatMap((t) => itemsForTest(company, t, [u.key], fixes, fixed)).filter((i) => i.result === 'fail') }))
    .filter((h) => h.items.length > 0);
}

// ---------- C3 retest ----------

export type RetestOption = { id: string; label: string; cost: number; verdict: 'best' | 'sampleOnly' | 'ineffective'; feedback: string };

export type RetestOutcome = {
  test: PlusTestId;
  option?: RetestOption;
  result: Result;
  explanation: string;
  /** Units checked at the retest that still fail this test. */
  stillFailing: string[];
  /** Units not checked at the retest that still have this weakness (passed by luck, if the test passed). */
  missed: string[];
};

export type RetestReport = {
  /** New random sample of different devices from the same groups. */
  newSample: SampleEntry[];
  /** Units that failed the first time, checked again. */
  originalFailures: string[];
  /** Everything checked at the retest. */
  checked: string[];
  fixed: UnitFixes;
  items: Record<PlusTestId, PlusItem[]>;
  outcomes: RetestOutcome[];
  awarded: boolean;
  /** 2026 rules: failing the retest means the Cyber Essentials certificate goes too. */
  certificateLost: boolean;
};

/** The retest's own seed, from the assessment's (so a sample code replays the retest too). */
export const retestSeed = (seed: number) => hashText(`retest:${seed}`) % SEED_LIMIT;

/** What the C3 fixes change on the devices: everywhere (best), only the units that were sampled, or nothing. */
export function retestFixes(sample: string[], failed: PlusTestId[], choices: Partial<Record<PlusTestId, string>>, options: Record<PlusTestId, RetestOption[]>): UnitFixes {
  const out: UnitFixes = {};
  for (const t of failed) {
    const v = options[t].find((o) => o.id === choices[t])?.verdict;
    out[t] = v === 'best' ? 'all' : v === 'sampleOnly' ? new Set(sample) : new Set();
  }
  return out;
}

/**
 * Retest (2026 rules): the assessor checks every unit that failed, plus a new random sample of different devices
 * from the same groups. Results follow the devices' state after the fixes: a fix to the sampled devices only passes
 * if the new sample happens to miss the unfixed ones (which are then still a risk). Nothing is forced.
 */
export function evaluateRetest(
  company: Company,
  fixes: Fixes,
  seed: number,
  failed: PlusTestId[],
  choices: Partial<Record<PlusTestId, string>>,
  options: Record<PlusTestId, RetestOption[]>,
  table: SampleTable = DEFAULT_TABLE,
): RetestReport {
  const sample = assessmentSample(company, seed, table);
  const originalFailures = failingUnits(company, fixes, SAMPLED_TESTS.filter((t) => failed.includes(t))).filter((k) => sample.includes(k));
  const newSample = drawSample(company, retestSeed(seed), table, sample);
  const checked = [...new Set([...originalFailures, ...newSample.map((e) => e.key)])];
  const fixed = retestFixes(sample, failed, choices, options);
  const items = {} as Record<PlusTestId, PlusItem[]>;
  for (const t of PLUS_TESTS) items[t] = failed.includes(t) ? itemsForTest(company, t, checked, fixes, fixed) : [];
  const outcomes: RetestOutcome[] = failed.map((test) => {
    const option = options[test].find((o) => o.id === choices[test]);
    const failing = items[test].filter((i) => i.result === 'fail');
    const stillFailing = [...new Set(failing.map((i) => i.unitKey ?? i.key))];
    const missed = test === 'CEP-01' ? [] : failingUnits(company, fixes, [test], fixed).filter((k) => !checked.includes(k));
    const result = testResult(items[test]);
    let explanation: string;
    if (!option) explanation = 'No fix was chosen, so the failure is still there at the retest.';
    else if (result === 'pass' && missed.length) explanation = `Passed, but only because the new sample missed ${missed.length} device${missed.length === 1 ? '' : 's'} you didn't fix. They're still a risk.`;
    else if (result === 'pass') explanation = `${option.feedback} Every device checked passed.`;
    else if (option.verdict === 'sampleOnly') explanation = `${option.feedback} The new sample picked devices you didn't fix.`;
    else explanation = option.feedback;
    return { test, option, result, explanation, stillFailing, missed };
  });
  const awarded = outcomes.every((o) => o.result === 'pass');
  return { newSample, originalFailures, checked, fixed, items, outcomes, awarded, certificateLost: !awarded };
}

/** Fix budget for C3: enough for the best fix to every failed test, and nothing spare. */
export function retestBudget(failed: PlusTestId[], options: Record<PlusTestId, RetestOption[]>): number {
  return failed.reduce((n, t) => n + (options[t].find((o) => o.verdict === 'best')?.cost ?? 0), 0);
}

export function retestSpent(choices: Partial<Record<PlusTestId, string>>, options: Record<PlusTestId, RetestOption[]>, failed: PlusTestId[]): number {
  return failed.reduce((n, t) => n + (options[t].find((o) => o.id === choices[t])?.cost ?? 0), 0);
}
