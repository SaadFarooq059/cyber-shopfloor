/**
 * Module C — Cyber Essentials Plus (SPEC §17). Pure functions, no React, so they can be unit tested.
 *
 * Results come from Module B: a check linked to a finding fails while that finding is unfixed or fixed
 * "ineffectively" in B2. If Module B wasn't played, the company model's default state applies.
 * The assessor samples individual device units (a "Finance PCs (x3)" asset is three units), so the retest's new
 * random sample can land on units the first sample missed.
 */
import type { Company, PlusCloud, PlusDevice, PlusService, PlusUpdate } from '@/lib/schema/company';
import type { Fixes } from './essentials';

export const PLUS_TESTS = ['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'] as const;
export type PlusTestId = (typeof PLUS_TESTS)[number];
export const DEVICE_TESTS: PlusTestId[] = ['CEP-02', 'CEP-03', 'CEP-05'];
export type Result = 'pass' | 'fail';
export type MalwareOutcome = 'blocked' | 'delivered' | 'opened';

export type PlusSheet = { rows: Record<string, { action: string; owner: string; date: string }>; note: string };

/** Saved Module C progress for one company. */
export type PlusProgress = {
  /** Seeds the assessor's random samples; set when the assessment starts. */
  seed?: number;
  /** The assessor's sample (unit keys), fixed when the assessment starts. */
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

export type Unit = { key: string; deviceId: string; assetId: string; n: number; of: number; label: string };

/** Every individual in-scope end-user device the assessor could pick. */
export function units(company: Company): Unit[] {
  const plus = company.plus;
  if (!plus) return [];
  return plus.devices.flatMap((d) => {
    const name = (company.assets.find((a) => a.id === d.assetId)?.name ?? d.assetId).replace(/\s*\(x\d+\)\s*$/i, '');
    return Array.from({ length: d.units }, (_, i) => ({
      key: `${d.id}#${i + 1}`,
      deviceId: d.id,
      assetId: d.assetId,
      n: i + 1,
      of: d.units,
      label: d.units > 1 ? `${name} · unit ${i + 1} of ${d.units}` : name,
    }));
  });
}

/** How many units the assessor samples: the model's own figure, else about a fifth, at least 3. */
export function sampleSize(company: Company): number {
  const all = units(company).length;
  return Math.min(all, company.plus?.sampleSize ?? Math.max(3, Math.ceil(all / 5)));
}

/**
 * Draws `size` different units at random, never from `exclude`. `mustInclude` units (if eligible) go in first:
 * the simulation uses this so a sample always gives the learner something to find (a real sample is just random).
 */
export function drawSample(all: Unit[], seed: number, size: number, exclude: string[] = [], mustInclude: string[] = []): string[] {
  const pool = all.filter((u) => !exclude.includes(u.key));
  const r = rng(seed);
  const shuffled = pool.map((u) => ({ u, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.u.key);
  const forced = mustInclude.filter((k) => shuffled.includes(k));
  const out = [...new Set([...forced, ...shuffled])].slice(0, Math.min(size, pool.length));
  // Keep the order stable for display: by device, then unit number.
  const order = new Map(all.map((u, i) => [u.key, i]));
  return out.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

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

function serviceItem(company: Company, s: PlusService, fixes: Fixes): PlusItem {
  const result = checkResult(company, s, fixes);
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

function deviceItems(company: Company, d: PlusDevice, unit: Unit, fixes: Fixes): PlusItem[] {
  const p = checkResult(company, d.patching, fixes);
  const updates = p === 'fail' ? d.patching.updates : d.patching.updates.filter((u) => !breaksPatchRule(u));
  const m = checkResult(company, d.malware, fixes);
  const s = checkResult(company, d.separation, fixes);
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

function cloudItem(company: Company, c: PlusCloud, fixes: Fixes): PlusItem {
  const r = checkResult(company, c, fixes);
  const normal = r === 'fail' ? c.normalPromptedOnFail : true;
  const admin = r === 'fail' ? c.adminPromptedOnFail : true;
  return {
    key: `CEP-04:${c.id}`,
    test: 'CEP-04',
    label: assetName(company, c.assetId),
    assetId: c.assetId,
    result: normal && admin ? 'pass' : 'fail',
    evidence: { kind: 'mfa', normal, admin },
    reason:
      normal && admin
        ? 'Pass: both the normal and the admin account were asked for a second factor from a browser the service hadn’t seen before.'
        : `Fail: the ${!normal && !admin ? 'normal and admin accounts' : !normal ? 'normal account' : 'admin account'} signed in from an untrusted browser without being asked for MFA. MFA is needed on every account, where the service offers it.`,
    finding: r === 'fail' ? c.finding : undefined,
  };
}

/** Everything the assessor checks for one test, given the sample. */
export function itemsForTest(company: Company, test: PlusTestId, sample: string[], fixes: Fixes): PlusItem[] {
  const plus = company.plus;
  if (!plus) return [];
  if (test === 'CEP-01') return plus.services.map((s) => serviceItem(company, s, fixes));
  if (test === 'CEP-04') return plus.cloud.map((c) => cloudItem(company, c, fixes));
  const all = units(company);
  return sample.flatMap((key) => {
    const unit = all.find((u) => u.key === key);
    const device = unit && plus.devices.find((d) => d.id === unit.deviceId);
    return unit && device ? deviceItems(company, device, unit, fixes).filter((i) => i.test === test) : [];
  });
}

export function testResult(items: PlusItem[]): Result {
  return items.some((i) => i.result === 'fail') ? 'fail' : 'pass';
}

/** Units whose device would fail at least one device test right now. */
export function failingUnits(company: Company, fixes: Fixes, tests: PlusTestId[] = DEVICE_TESTS): string[] {
  const all = units(company);
  return all
    .filter((u) => tests.some((t) => itemsForTest(company, t, [u.key], fixes).some((i) => i.result === 'fail')))
    .map((u) => u.key);
}

/** The assessor's sample for C2. Includes at least one weak unit when there is one, so there is something to find. */
export function assessmentSample(company: Company, seed: number, fixes: Fixes): string[] {
  const all = units(company);
  const weak = failingUnits(company, fixes);
  const pick = weak.length ? [weak[Math.floor(rng(seed ^ 0x9e3779b9)() * weak.length)] as string] : [];
  return drawSample(all, seed, sampleSize(company), [], pick);
}

// ---------- C3 retest ----------

export type RetestOption = { id: string; label: string; cost: number; verdict: 'best' | 'sampleOnly' | 'ineffective'; feedback: string };

export type RetestOutcome = {
  test: PlusTestId;
  option?: RetestOption;
  result: Result;
  explanation: string;
  /** Device tests: units in the new sample that still fail. */
  stillFailing: string[];
};

export type RetestReport = { newSample: string[]; outcomes: RetestOutcome[]; awarded: boolean };

/**
 * Retest (2026 rules): the assessor checks the original sample PLUS a new random sample of different devices.
 * - best: the fix covers every in-scope device or account, so it passes.
 * - sampleOnly: only the originally sampled units were fixed; any other affected unit in the new sample fails.
 * - ineffective (or no choice): the failure is still there.
 */
export function evaluateRetest(
  company: Company,
  fixes: Fixes,
  seed: number,
  originalSample: string[],
  failed: PlusTestId[],
  choices: Partial<Record<PlusTestId, string>>,
  options: Record<PlusTestId, RetestOption[]>,
): RetestReport {
  const all = units(company);
  const chosen = (t: PlusTestId) => options[t].find((o) => o.id === choices[t]);
  // Units still broken after a sample-only fix: affected units the first sample missed.
  const leftBroken = (t: PlusTestId) =>
    all.filter((u) => !originalSample.includes(u.key) && itemsForTest(company, t, [u.key], fixes).some((i) => i.result === 'fail')).map((u) => u.key);
  // One new sample for the whole retest; a real random sample would often land on a missed unit, so the simulation includes one.
  const forced = failed.filter((t) => DEVICE_TESTS.includes(t) && chosen(t)?.verdict === 'sampleOnly').map((t) => leftBroken(t)[0]).filter((k): k is string => !!k);
  const newSample = drawSample(all, seed ^ 0x5bd1e995, sampleSize(company), originalSample, forced);

  const outcomes: RetestOutcome[] = failed.map((test) => {
    const option = chosen(test);
    if (!option) return { test, result: 'fail', explanation: 'No fix was chosen, so the failure is still there at the retest.', stillFailing: [] };
    if (option.verdict === 'best') return { test, option, result: 'pass', explanation: `${option.feedback} The original sample and the new devices all pass.`, stillFailing: [] };
    if (option.verdict === 'sampleOnly' && DEVICE_TESTS.includes(test)) {
      const broken = leftBroken(test).filter((k) => newSample.includes(k));
      if (!broken.length) {
        return {
          test,
          option,
          result: 'pass',
          explanation: 'It passed this time only because every affected device happened to be in the first sample. On a real site you can’t count on that.',
          stillFailing: [],
        };
      }
      return { test, option, result: 'fail', explanation: `${option.feedback} The new sample picked devices you didn’t fix.`, stillFailing: broken };
    }
    return { test, option, result: 'fail', explanation: option.feedback, stillFailing: [] };
  });
  return { newSample, outcomes, awarded: outcomes.every((o) => o.result === 'pass') };
}

/** Fix budget for C3: enough for the best fix to every failed test, and nothing spare. */
export function retestBudget(failed: PlusTestId[], options: Record<PlusTestId, RetestOption[]>): number {
  return failed.reduce((n, t) => n + (options[t].find((o) => o.verdict === 'best')?.cost ?? 0), 0);
}

export function retestSpent(choices: Partial<Record<PlusTestId, string>>, options: Record<PlusTestId, RetestOption[]>, failed: PlusTestId[]): number {
  return failed.reduce((n, t) => n + (options[t].find((o) => o.id === choices[t])?.cost ?? 0), 0);
}
