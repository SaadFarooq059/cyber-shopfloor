/**
 * The readiness report (SPEC §19.2) as plain data, built from the selected company, its saved progress and the
 * content. The page renders it; the .xlsx and JSON exports write it. Pure: no React, no SheetJS, no Zod.
 */
import type { Company, Finding } from '@/lib/schema/company';
import type { Scenario } from '@/lib/schema/scenario';
import type { ControlKey } from '@/lib/schema/common';
import type { Essentials, PlusContent } from '@/lib/schema/modules';
import type { OwnContent } from '@/lib/schema/own';
import type { DanzellContent } from '@/lib/schema/danzell';
import { CONTROL_KEYS } from '@/lib/schema/keys';
import type { CompanyProgress, DanzellStatus } from '@/lib/engine/progress';
import { awarenessSummaries, isoDatePlusDays } from '@/lib/engine/progress';
import { assessableFindings, chosenOption, controlReadiness, SCOPE_LABELS, type ScopeAnswer } from '@/lib/engine/essentials';
import { checkResult, PLUS_TESTS, type PlusTestId } from '@/lib/engine/plus';
import { plusResults, type PlusResults } from '@/lib/plus/report';
import { worstVerdict } from '@/lib/engine/run';
import { questionForFinding } from '@/lib/own/readiness';
import { sectionReadiness, type SectionReadiness } from '@/lib/danzell/sections';
import { checkKey, checkReadiness } from '@/lib/danzell/checks';

export type FindingStatus = 'open' | 'fixed' | 'partly' | 'ineffective';
export const FINDING_STATUS: Record<FindingStatus, string> = { open: 'Open', fixed: 'Fixed', partly: 'Partly fixed', ineffective: 'Fix would not work' };
export const DANZELL_STATUS: Record<DanzellStatus, string> = { ready: 'Ready', gap: 'Gap', check: 'Needs checking', notAssessed: 'Not assessed' };

export type ReportFinding = {
  key: string;
  asset: string;
  title: string;
  detail: string;
  severity: Finding['severity'];
  status: FindingStatus;
  fix?: string;
  autoFail: boolean;
  check: boolean;
};

export type PlanRow = {
  key: string;
  priority: number;
  action: string;
  asset: string;
  control: string;
  why: string;
  autoFail: boolean;
  owner: string;
  date: string;
  done: boolean;
};

export type Report = {
  generatedAt: string;
  own: boolean;
  company: { name: string; description: string; location: string; headcount: number; areas: number; devices: number; people: number; suppliers: number; boardLevel: string[] };
  scope: { asset: string; area: string; type: string; decision: string; suggested: string }[];
  controls: { control: ControlKey; label: string; percent: number | null; findings: ReportFinding[] }[];
  danzell: SectionReadiness[];
  /** The built-in Danzell readiness sheet: every check with the status (yours if you changed it), owner and date. */
  danzellSheet: { section: string; check: string; flag: string; status: DanzellStatus; owner: string; date: string }[];
  plus: {
    available: boolean;
    tests: { id: PlusTestId; title: string; likely: 'pass' | 'fail'; reasons: string[] }[];
    /** The practice assessment's results report (Module C), once assessment day is done. */
    results: PlusResults | null;
  };
  awareness: { id: string; title: string; outcome: string; flags: string; completed: string }[];
  plan: PlanRow[];
};

const MFA_RE = /mfa|multi-factor|2fa|two-factor/i;
const UNSUPPORTED_RE = /unsupported|no longer supported|end of life/i;

/** Automatic-fail topics: own companies from the question; bundled models from the finding's wording. */
function isAutoFail(f: Finding, own: Pick<OwnContent, 'questions'> | undefined, ownCompany: boolean): boolean {
  if (ownCompany && own) return !!questionForFinding(f.id, own)?.autoFail;
  const text = `${f.title} ${f.detail}`;
  return (f.control === 'userAccessControl' && MFA_RE.test(text)) || (f.control === 'securityUpdates' && (f.severity === 'high' || UNSUPPORTED_RE.test(text)));
}

export function buildReport(input: {
  company: Company;
  progress: CompanyProgress;
  scenarios: Scenario[];
  essentials: Pick<Essentials, 'controls'>;
  plus: Pick<PlusContent, 'tests' | 'sampling' | 'retest' | 'report'>;
  danzell: Pick<DanzellContent, 'sections' | 'checks' | 'autoFailTopics'>;
  own?: Pick<OwnContent, 'questions' | 'labels'>;
  now?: Date;
}): Report {
  const { company, progress, essentials, plus, danzell, own } = input;
  const now = input.now ?? new Date();
  const ownCompany = company.id.startsWith('my-');
  const zone = (id: string) => company.zones.find((z) => z.id === id)?.name ?? id;
  const person = (id?: string) => company.people.find((p) => p.id === id);
  const board = company.people.filter((p) => p.isBoardLevel);
  const fixes = progress.fixes;

  const findings: (ReportFinding & { control: ControlKey; ownerId?: string })[] = assessableFindings(company).map((r) => {
    const opt = chosenOption(r, fixes);
    const status: FindingStatus = !opt ? 'open' : opt.verdict === 'best' ? 'fixed' : opt.verdict === 'acceptable' ? 'partly' : 'ineffective';
    return {
      key: r.key,
      asset: r.asset.name,
      title: r.finding.title,
      detail: r.finding.detail,
      severity: r.finding.severity,
      status,
      ...(opt ? { fix: opt.label } : {}),
      autoFail: isAutoFail(r.finding, own, ownCompany),
      check: /-check$/.test(r.finding.id),
      control: r.finding.control,
      ownerId: r.asset.ownerPersonId,
    };
  });

  const readiness = controlReadiness(company, fixes);
  const controls = CONTROL_KEYS.map((control) => ({
    control,
    label: essentials.controls.labels[control],
    percent: readiness.find((r) => r.control === control)?.percent ?? null,
    findings: findings
      .filter((f) => f.control === control)
      .map((f): ReportFinding => ({ key: f.key, asset: f.asset, title: f.title, detail: f.detail, severity: f.severity, status: f.status, ...(f.fix ? { fix: f.fix } : {}), autoFail: f.autoFail, check: f.check })),
  }));

  // Cyber Essentials Plus: which tests would likely fail now, and why.
  const findingTitle = (key?: string) => {
    if (!key) return '';
    const [aid, fid] = key.split('/');
    const a = company.assets.find((x) => x.id === aid);
    const f = a?.findings.find((x) => x.id === fid);
    return a && f ? `${a.name}: ${f.title}` : key;
  };
  const p = company.plus;
  const tests = p
    ? PLUS_TESTS.map((id) => {
        const checks: { finding?: string; defaultResult?: 'pass' | 'fail' }[] =
          id === 'CEP-01' ? p.services : id === 'CEP-02' ? p.devices.map((d) => d.patching) : id === 'CEP-03' ? p.devices.map((d) => d.malware) : id === 'CEP-04' ? p.cloud : p.devices.map((d) => d.separation);
        const failing = checks.filter((c) => checkResult(company, c, fixes) === 'fail');
        return {
          id,
          title: plus.tests[id]?.title ?? id,
          likely: failing.length ? ('fail' as const) : ('pass' as const),
          reasons: failing.length ? failing.map((c) => (c.finding ? findingTitle(c.finding) : 'Fails in this model by default.')) : [checks.length ? 'Nothing found that would fail this test.' : 'Nothing in scope for this test.'],
        };
      })
    : [];

  const awareness = awarenessSummaries(company, input.scenarios, progress).map((s) => ({
    id: s.scenario.id,
    title: s.scenario.title,
    outcome: { best: 'Best choices throughout', acceptable: 'Some acceptable choices', risky: 'At least one risky choice' }[worstVerdict(s.run) ?? 'best'],
    flags: s.flags.total ? `${s.flags.found} of ${s.flags.total}` : '—',
    completed: s.completedAt.slice(0, 10),
  }));

  // Action plan: everything not properly fixed. Automatic-fail topics first, then severity; "check" items after gaps.
  const sev = { high: 0, medium: 1, low: 2 } as const;
  const edits = progress.report?.plan ?? {};
  const plan: PlanRow[] = findings
    .filter((f) => f.status !== 'fixed')
    .sort((a, b) => Number(b.autoFail) - Number(a.autoFail) || Number(a.check) - Number(b.check) || sev[a.severity] - sev[b.severity] || a.asset.localeCompare(b.asset))
    .map((f, i) => {
      const e = edits[f.key] ?? {};
      const days = f.autoFail ? 14 : f.severity === 'high' ? 30 : f.severity === 'medium' ? 60 : 90;
      return {
        key: f.key,
        priority: i + 1,
        action: f.check ? f.title : f.status === 'open' ? `Fix: ${f.title}` : `Finish fixing: ${f.title}`,
        asset: f.asset,
        control: essentials.controls.labels[f.control],
        why: f.autoFail ? 'Automatic-fail topic' : `${f.severity[0]!.toUpperCase()}${f.severity.slice(1)} risk`,
        autoFail: f.autoFail,
        owner: e.owner ?? person(f.ownerId)?.jobTitle ?? board[0]?.jobTitle ?? '',
        date: e.date ?? isoDatePlusDays(days, now),
        done: !!e.done,
      };
    });

  const L = own?.labels;
  return {
    generatedAt: now.toISOString(),
    own: ownCompany,
    company: {
      name: company.name,
      description: company.description,
      location: company.location,
      headcount: company.headcount,
      areas: company.zones.length,
      devices: company.assets.length,
      people: company.people.length,
      suppliers: company.suppliers.length,
      boardLevel: board.map((b) => b.jobTitle),
    },
    scope: company.assets.map((a) => {
      const ans = progress.scope[a.id] as ScopeAnswer | undefined;
      return {
        asset: a.name,
        area: zone(a.zoneId),
        type: L?.categories[a.category] ?? a.category,
        decision: ans ? SCOPE_LABELS[ans] : 'Not decided yet',
        suggested: a.scopeHint === 'likelyInScope' ? 'Likely in scope' : a.scopeHint === 'likelyOutOfScope' ? 'Likely out of scope' : 'Seek advice',
      };
    }),
    controls,
    danzell: sectionReadiness(company, progress, danzell, own),
    danzellSheet: (() => {
      const ready = new Map(checkReadiness(company, progress, danzell).map((c) => [c.id, c]));
      const saved = progress.danzell;
      return danzell.checks.map((c) => {
        const sec = danzell.sections.find((s) => s.id === c.section)!;
        const k = checkKey(c.id);
        const suggested = ready.get(c.id)?.status ?? 'check';
        return {
          section: `${sec.prefixes[0]} – ${sec.title}`,
          check: c.text,
          flag: c.autoFail ? `Automatic fail: ${danzell.autoFailTopics.find((t) => t.id === c.autoFail)?.label ?? c.autoFail}` : c.mustMeet ? 'Must meet' : '',
          status: suggested === 'notAssessed' ? suggested : (saved?.status[k] ?? suggested),
          owner: saved?.owners?.[k] ?? '',
          date: saved?.dates?.[k] ?? '',
        };
      });
    })(),
    plus: { available: !!p, tests, results: progress.plus && PLUS_TESTS.every((t) => progress.plus?.checked[t]) ? plusResults({ company, fixes, p: progress.plus, text: plus, today: input.now }) : null },
    awareness,
    plan,
  };
}
