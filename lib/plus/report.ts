/**
 * The end-of-assessment results report for Module C (Cyber Essentials Plus): the verdict, results per test, the
 * weaknesses found (with the Danzell section, severity, recommended fix, owner and date), the weaknesses on devices
 * that weren't sampled, what changed at the retest, and a prioritised action plan. Pure: no React, no SheetJS.
 */
import type { Company } from '@/lib/schema/company';
import type { PlusContent } from '@/lib/schema/modules';
import type { Fixes } from '@/lib/engine/essentials';
import {
  assessmentSample,
  evaluateRetest,
  hiddenWeaknesses,
  itemsForTest,
  PLUS_TESTS,
  sampleCode,
  testResult,
  units,
  type PlusItem,
  type PlusProgress,
  type PlusTestId,
  type RetestOption,
} from '@/lib/engine/plus';

export type Severity = 'autoFail' | 'high' | 'medium';
export const SEVERITY_ORDER: Severity[] = ['autoFail', 'high', 'medium'];
/** Patching (14 days) and MFA on cloud services are automatic fails; exposure and malware high; separation medium. */
export const TEST_SEVERITY: Record<PlusTestId, Severity> = { 'CEP-01': 'high', 'CEP-02': 'autoFail', 'CEP-03': 'high', 'CEP-04': 'autoFail', 'CEP-05': 'medium' };
/** The Danzell section each test relates to. */
export const TEST_SECTION: Record<PlusTestId, string> = {
  'CEP-01': 'A4 Firewalls',
  'CEP-02': 'A6 Security update management',
  'CEP-03': 'A8 Malware protection',
  'CEP-04': 'A7 User access control',
  'CEP-05': 'A7 User access control',
};

export type WeaknessRow = {
  id: string;
  test: PlusTestId;
  testTitle: string;
  device: string;
  assetId?: string;
  zone: string;
  section: string;
  problem: string;
  severity: Severity;
  fix: string;
  owner: string;
  date: string;
  /** After a retest: whether it was fixed. */
  status?: 'fixed' | 'still failing';
};

export type HiddenRow = { id: string; device: string; zone: string; group: string; problems: { test: PlusTestId; section: string; problem: string; severity: Severity }[] };
export type TestRow = { id: PlusTestId; title: string; result: 'pass' | 'fail'; tested: string[]; failed: { device: string; problem: string }[]; atRetest: boolean };
export type RetestRow = { test: PlusTestId; title: string; fix: string; scope: string; result: 'pass' | 'fail'; explanation: string; stillFailing: string[]; missed: string[] };
export type PlanItem = { id: string; test: PlusTestId; severity: Severity; action: string; why: string; devices: string[]; hiddenDevices: string[]; owner: string; date: string };

export type PlusResults = {
  stage: 'assessment' | 'retest';
  code: string;
  verdict: 'pass' | 'fail';
  reason: string;
  certificateLost: boolean;
  tests: TestRow[];
  weaknesses: WeaknessRow[];
  hidden: HiddenRow[];
  retest: { newDevices: string[]; checkedAgain: string[]; rows: RetestRow[] } | null;
  plan: PlanItem[];
};

/** "What's wrong", in a few words, from what the assessor saw. */
export function problemOf(i: PlusItem): string {
  const e = i.evidence;
  switch (e.kind) {
    case 'scan':
      return `Reachable from the internet: ${e.seen}`;
    case 'patch': {
      const bad = e.updates.find((u) => u.unsupported || ((u.cvss >= 7 || u.vendorRating === 'high' || u.vendorRating === 'critical') && u.daysAvailable > 14));
      if (!bad) return 'Updates missing';
      return bad.unsupported ? `${bad.title} (no longer supported)` : `${bad.title}: rated ${bad.vendorRating}, available ${bad.daysAvailable} days (over 14)`;
    }
    case 'malware':
      return `A harmless test file ${e.email === 'opened' ? 'from email' : 'from the web'} opened with nothing stopping it`;
    case 'mfa':
      return `No MFA prompt for the ${!e.normal && !e.admin ? 'normal and admin accounts' : !e.normal ? 'normal account' : 'admin account'}`;
    case 'separation':
      return `${e.task}: ${e.seen}`;
  }
}

const addDays = (from: Date, days: number) => {
  const d = new Date(from.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export function plusResults(input: {
  company: Company;
  fixes: Fixes;
  p: PlusProgress;
  text: Pick<PlusContent, 'tests' | 'sampling' | 'retest' | 'report'>;
  today?: Date;
}): PlusResults | null {
  const { company, fixes, p, text } = input;
  if (!company.plus || p.seed === undefined) return null;
  const today = input.today ?? new Date();
  const table = text.sampling.table;
  const options = text.retest.options as Record<PlusTestId, RetestOption[]>;
  const sample = assessmentSample(company, p.seed, table);
  const unitsByKey = new Map(units(company).map((u) => [u.key, u]));
  const zoneOf = (assetId?: string) => company.zones.find((z) => z.id === company.assets.find((a) => a.id === assetId)?.zoneId)?.name ?? '—';
  const label = (k: string) => unitsByKey.get(k)?.label ?? k;
  const bestFix = (t: PlusTestId) => options[t]?.find((o) => o.verdict === 'best')?.label ?? '';
  const edit = (id: string, sev: Severity) => ({ owner: p.reportEdits?.[id]?.owner ?? '', date: p.reportEdits?.[id]?.date ?? addDays(today, text.report.targetDays[sev]) });

  const day: Record<PlusTestId, PlusItem[]> = Object.fromEntries(PLUS_TESTS.map((t) => [t, itemsForTest(company, t, sample, fixes)])) as Record<PlusTestId, PlusItem[]>;
  const failed = PLUS_TESTS.filter((t) => testResult(day[t]) === 'fail');
  const rt = p.retestDone && failed.length ? evaluateRetest(company, fixes, p.seed, failed, p.retest, options, table) : null;

  const tests: TestRow[] = PLUS_TESTS.map((t) => {
    const items = rt && failed.includes(t) ? rt.items[t] : day[t];
    return {
      id: t,
      title: text.tests[t]?.title ?? t,
      result: testResult(items),
      tested: [...new Set(items.map((i) => i.label))],
      failed: items.filter((i) => i.result === 'fail').map((i) => ({ device: i.label, problem: problemOf(i) })),
      atRetest: !!rt && failed.includes(t),
    };
  });

  const stillFailing = new Set(rt ? PLUS_TESTS.flatMap((t) => rt.items[t].filter((i) => i.result === 'fail').map((i) => `${t}:${i.unitKey ?? i.key}`)) : []);
  const weaknesses: WeaknessRow[] = PLUS_TESTS.flatMap((t) =>
    day[t]
      .filter((i) => i.result === 'fail')
      .map((i) => {
        const id = `${t}:${i.unitKey ?? i.key}`;
        const severity = TEST_SEVERITY[t];
        const fixedEverywhere = rt?.fixed[t] === 'all' || (rt?.fixed[t] instanceof Set && (rt.fixed[t] as Set<string>).has(i.unitKey ?? ''));
        return {
          id,
          test: t,
          testTitle: text.tests[t]?.title ?? t,
          device: i.label,
          assetId: i.assetId,
          zone: zoneOf(i.assetId),
          section: TEST_SECTION[t],
          problem: problemOf(i),
          severity,
          fix: bestFix(t),
          ...edit(id, severity),
          ...(rt ? { status: stillFailing.has(id) || !fixedEverywhere ? ('still failing' as const) : ('fixed' as const) } : {}),
        };
      }),
  );
  // Weaknesses found at the retest on new devices go in the table too.
  if (rt)
    for (const t of failed)
      for (const i of rt.items[t].filter((x) => x.result === 'fail')) {
        const id = `${t}:${i.unitKey ?? i.key}`;
        if (weaknesses.some((w) => w.id === id)) continue;
        const severity = TEST_SEVERITY[t];
        weaknesses.push({ id, test: t, testTitle: text.tests[t]?.title ?? t, device: `${i.label} (found at the retest)`, assetId: i.assetId, zone: zoneOf(i.assetId), section: TEST_SECTION[t], problem: problemOf(i), severity, fix: bestFix(t), ...edit(id, severity), status: 'still failing' });
      }

  const tested = rt ? [...new Set([...sample, ...rt.checked])] : sample;
  const hidden: HiddenRow[] = hiddenWeaknesses(company, fixes, tested, rt?.fixed).map((h) => ({
    id: h.key,
    device: h.label,
    zone: zoneOf(h.assetId),
    group: h.group,
    problems: h.items.map((i) => ({ test: i.test, section: TEST_SECTION[i.test], problem: problemOf(i), severity: TEST_SEVERITY[i.test] })),
  }));

  const retest = rt
    ? {
        newDevices: rt.newSample.map((e) => label(e.key)),
        checkedAgain: rt.originalFailures.map(label),
        rows: rt.outcomes.map((o) => ({
          test: o.test,
          title: text.tests[o.test]?.title ?? o.test,
          fix: o.option?.label ?? 'No fix chosen',
          scope: o.option?.verdict === 'best' ? 'Every device and account' : o.option?.verdict === 'sampleOnly' ? 'Only the devices that were sampled' : 'Nothing changed on the devices',
          result: o.result,
          explanation: o.explanation,
          stillFailing: o.stillFailing.map(label),
          missed: o.missed.map(label),
        })),
      }
    : null;

  // The plan: one action per test with a problem anywhere (found or hidden), automatic-fail first.
  const plan: PlanItem[] = PLUS_TESTS.map((t) => {
    const found = weaknesses.filter((w) => w.test === t && w.status !== 'fixed').map((w) => w.device);
    const hid = hidden.filter((h) => h.problems.some((x) => x.test === t)).map((h) => h.device);
    return { t, found, hid };
  })
    .filter((x) => x.found.length || x.hid.length)
    .map(({ t, found, hid }) => {
      const severity = TEST_SEVERITY[t];
      const id = `plan:${t}`;
      return {
        id,
        test: t,
        severity,
        action: bestFix(t),
        why: `${text.tests[t]?.title ?? t}: ${found.length ? `failed on ${found.length} device${found.length === 1 ? '' : 's'} tested` : 'not caught today'}${hid.length ? `, and ${hid.length} untested device${hid.length === 1 ? '' : 's'} ha${hid.length === 1 ? 's' : 've'} the same problem` : ''}.`,
        devices: [...new Set(found)],
        hiddenDevices: hid,
        ...edit(id, severity),
      };
    })
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));

  const failNow = tests.filter((t) => t.result === 'fail');
  const verdict: 'pass' | 'fail' = failNow.length ? 'fail' : 'pass';
  const names = (list: TestRow[]) => list.map((t) => t.title.toLowerCase()).join(', ');
  const reason = rt
    ? verdict === 'pass'
      ? `Every device checked at the retest passed${hidden.length ? `, though ${hidden.length} device${hidden.length === 1 ? '' : 's'} nobody tested still ha${hidden.length === 1 ? 's' : 've'} problems` : ''}.`
      : `The retest failed again on ${names(failNow)}, so Cyber Essentials Plus isn't awarded and the Cyber Essentials certificate is lost too.`
    : verdict === 'pass'
      ? `All five tests passed on the sampled devices${hidden.length ? `, but ${hidden.length} device${hidden.length === 1 ? '' : 's'} outside the sample still ha${hidden.length === 1 ? 's' : 've'} problems` : ''}.`
      : `${failNow.length} of 5 tests failed on the sampled devices (${names(failNow)}); fix them everywhere before the retest.`;

  return { stage: rt ? 'retest' : 'assessment', code: sampleCode(p.seed), verdict, reason, certificateLost: !!rt && verdict === 'fail', tests, weaknesses, hidden, retest, plan };
}
