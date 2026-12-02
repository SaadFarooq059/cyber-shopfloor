/**
 * The built-in Danzell readiness sheet (content/danzell.json → checks): a suggested status for each of our own
 * plain-English checks, worked out from what the simulator knows: Module B findings and fixes (or, for your own
 * company, its readiness answers, which become findings), the scope decisions, and the people. Pure.
 */
import type { Company } from '@/lib/schema/company';
import type { DanzellContent } from '@/lib/schema/danzell';
import type { CompanyProgress, DanzellStatus } from '@/lib/engine/progress';
import { assessableFindings, chosenOption } from '@/lib/engine/essentials';

export type DanzellCheck = DanzellContent['checks'][number];
export type CheckReadiness = { id: string; status: DanzellStatus; reasons: string[] };

/** Saved keys for a check's status, notes, owner and date (shared maps with the per-question entries). */
export const checkKey = (id: string) => `chk:${id}`;

export function checkReadiness(company: Company, progress: CompanyProgress, content: Pick<DanzellContent, 'checks' | 'sections'>): CheckReadiness[] {
  const findings = assessableFindings(company);
  const own = company.id.startsWith('my-');
  const answers = (company.meta as { readinessAnswers?: Record<string, Record<string, string>> } | undefined)?.readinessAnswers;
  return content.checks.map((c) => {
    const section = content.sections.find((s) => s.id === c.section);
    if (section?.assessed === false) return { id: c.id, status: 'notAssessed' as const, reasons: section.note ? [section.note] : [] };
    const p = c.prefill;
    switch (p.kind) {
      case 'manual':
        return { id: c.id, status: 'check' as const, reasons: ['Check this yourself: the simulator has nothing to go on.'] };
      case 'board': {
        const board = company.people.find((x) => x.isBoardLevel);
        return board
          ? { id: c.id, status: 'check' as const, reasons: [`Confirm that ${board.jobTitle} will sign the declaration.`] }
          : { id: c.id, status: 'gap' as const, reasons: ['Nobody is marked as board level to sign the declaration.'] };
      }
      case 'scope': {
        const assets = company.assets.filter((a) => !p.category || a.category === p.category);
        const open = assets.filter((a) => !progress.scope[a.id]);
        const advice = assets.filter((a) => progress.scope[a.id] === 'advice');
        const reasons: string[] = [];
        if (open.length) reasons.push(`${open.length} of ${assets.length} ${p.category === 'Cloud' ? 'cloud services' : p.category === 'OT' ? 'machines' : 'devices and services'} have no scope decision yet (Module B, B1).`);
        if (advice.length) reasons.push(`Seek advice on: ${advice.map((a) => a.name).join(', ')}.`);
        if (!assets.length) return { id: c.id, status: 'ready' as const, reasons: ['Nothing of this kind in the model.'] };
        return { id: c.id, status: reasons.length ? ('check' as const) : ('ready' as const), reasons: reasons.length ? reasons : ['Every scope decision made (Module B, B1).'] };
      }
      case 'findings': {
        const re = new RegExp(p.match, 'i');
        const mine = findings.filter((r) => {
          if (p.control && r.finding.control !== p.control) return false;
          // Your own company: findings come from its readiness answers (f-<question>, f-<question>-check).
          const q = /^f-(.+?)(-check)?$/.exec(r.finding.id)?.[1];
          if (own && p.question && q) return q === p.question;
          return re.test(`${r.finding.title} ${r.finding.detail}`);
        });
        let status: DanzellStatus = 'ready';
        const reasons: string[] = [];
        for (const r of mine) {
          const v = chosenOption(r, progress.fixes)?.verdict;
          if (v === 'best') {
            reasons.push(`${r.asset.name}: ${r.finding.title} (fixed in Module B).`);
            continue;
          }
          const check = /-check$/.test(r.finding.id) && !v;
          if (check) status = status === 'gap' ? 'gap' : 'check';
          else status = 'gap';
          reasons.push(`${r.asset.name}: ${r.finding.title}${v === 'acceptable' ? ' (partly fixed)' : v === 'ineffective' ? ' (the fix chosen would not work)' : ''}.`);
        }
        // Your own company: readiness questions on this check that haven't been answered yet.
        if (own && p.question && answers && status === 'ready') {
          const unanswered = company.assets.filter((a) => answers[a.id] && !answers[a.id]![p.question!]);
          if (unanswered.length) {
            status = 'check';
            reasons.push(`Not answered yet for: ${unanswered.map((a) => a.name).join(', ')}.`);
          }
        }
        if (!reasons.length) reasons.push('No gaps recorded.');
        return { id: c.id, status, reasons };
      }
    }
  });
}

/** Counts by status, for summaries (the readiness report, the section headings). */
export function countStatuses(list: { status: DanzellStatus }[]): Record<DanzellStatus, number> {
  const out: Record<DanzellStatus, number> = { ready: 0, gap: 0, check: 0, notAssessed: 0 };
  for (const x of list) out[x.status]++;
  return out;
}
