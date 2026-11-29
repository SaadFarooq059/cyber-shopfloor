/**
 * Danzell readiness by section (SPEC §19.3) from what the simulator knows about the company: Module B scope and
 * fixes, the findings (from readiness answers for own companies), and the people. Pure, no question text.
 */
import type { Company } from '@/lib/schema/company';
import type { DanzellContent, DanzellSectionId } from '@/lib/schema/danzell';
import type { OwnContent } from '@/lib/schema/own';
import type { CompanyProgress, DanzellStatus } from '@/lib/engine/progress';
import { assessableFindings, chosenOption } from '@/lib/engine/essentials';
import { questionsFor } from '@/lib/own/readiness';

export type SectionReadiness = { id: DanzellSectionId; title: string; status: DanzellStatus; reasons: string[]; evidence: string; assessed: boolean };

export function sectionReadiness(company: Company, progress: CompanyProgress, danzell: Pick<DanzellContent, 'sections'>, own?: Pick<OwnContent, 'questions'>): SectionReadiness[] {
  const refs = assessableFindings(company);
  return danzell.sections.map((s) => {
    // Information-only sections (Insurance) are never rated.
    if (s.assessed === false) return { id: s.id, title: s.title, status: 'notAssessed' as const, reasons: s.note ? [s.note] : [], evidence: s.evidence, assessed: false };
    const reasons: string[] = [];
    let status: DanzellStatus = 'ready';
    const worse = (to: DanzellStatus, why: string) => {
      reasons.push(why);
      if (to === 'gap' || (to === 'check' && status === 'ready')) status = to;
    };
    switch (s.id) {
      case 'organisation':
        if (!company.people.some((p) => p.isBoardLevel)) worse('check', 'Nobody is marked as board level to sign the declaration.');
        worse('check', 'Confirm the registered details on the official form.');
        break;
      case 'scope': {
        const placed = company.assets.filter((a) => progress.scope[a.id]);
        if (placed.length < company.assets.length) worse('check', `${company.assets.length - placed.length} of ${company.assets.length} devices and services have no scope decision yet (Module B, B1).`);
        const advice = company.assets.filter((a) => progress.scope[a.id] === 'advice');
        if (advice.length) worse('check', `Seek advice on: ${advice.map((a) => a.name).join(', ')}.`);
        break;
      }
      default: {
        const mine = refs.filter((r) => r.finding.control === s.control);
        for (const r of mine) {
          const v = chosenOption(r, progress.fixes)?.verdict;
          if (v === 'best') continue;
          const check = /-check$/.test(r.finding.id);
          worse(check && !v ? 'check' : 'gap', `${r.asset.name}: ${r.finding.title}${v === 'acceptable' ? ' (partly fixed)' : v === 'ineffective' ? ' (fix chosen would not work)' : ''}.`);
        }
        // Own companies: questions for this control that haven't been answered yet.
        if (own && company.id.startsWith('my-')) {
          const answers = (company.meta as { readinessAnswers?: Record<string, Record<string, string>> } | undefined)?.readinessAnswers;
          if (answers) {
            const missing = company.assets.flatMap((a) => questionsFor(a.category, own).filter((q) => q.control === s.control && !answers[a.id]?.[q.id]).map(() => a.name));
            if (missing.length) worse('check', `Readiness questions not answered for: ${[...new Set(missing)].join(', ')}.`);
          }
        }
        if (!mine.length && status === 'ready') reasons.push('No gaps recorded.');
      }
    }
    return { id: s.id, title: s.title, status, reasons, evidence: s.evidence, assessed: true };
  });
}

// Automatic-fail topics (content/danzell.json) → the findings and readiness question that decide them.
// A6.4 (operating systems, router/firewall firmware) and A6.5 (applications) both come from the update findings.
const TOPIC_MATCH: Record<string, { question: string; re: RegExp }> = {
  osFirmware14: { question: 'updates', re: /14 days|update|patch|firmware/i },
  apps14: { question: 'updates', re: /14 days|update|patch/i },
  mfaCloud: { question: 'mfa', re: /mfa|multi-factor|2fa|two-factor/i },
};

/**
 * Status for an automatic-fail topic on its own (e.g. "MFA on every cloud account"), so a question about it isn't
 * marked as a gap just because something else in the same section is. Falls back to the section status.
 */
export function topicStatus(company: Company, progress: CompanyProgress, topicId: string, section: SectionReadiness | undefined): DanzellStatus {
  const m = TOPIC_MATCH[topicId];
  if (!m) return section?.status ?? 'check';
  if (section && !section.assessed) return 'notAssessed';
  const own = company.id.startsWith('my-');
  const mine = assessableFindings(company).filter((r) => {
    const q = /^f-(.+?)(-check)?$/.exec(r.finding.id)?.[1];
    if (own && q) return q === m.question;
    return m.re.test(`${r.finding.title} ${r.finding.detail}`) && (topicId === 'mfaCloud' ? r.finding.control === 'userAccessControl' : r.finding.control === 'securityUpdates');
  });
  let status: DanzellStatus = 'ready';
  for (const r of mine) {
    const v = chosenOption(r, progress.fixes)?.verdict;
    if (v === 'best') continue;
    if (/-check$/.test(r.finding.id) && !v) status = status === 'gap' ? 'gap' : 'check';
    else status = 'gap';
  }
  // Own companies: unanswered questions on the topic leave it to be checked.
  if (status === 'ready' && own) {
    const answers = (company.meta as { readinessAnswers?: Record<string, Record<string, string>> } | undefined)?.readinessAnswers ?? {};
    const relevant = company.assets.filter((a) => (topicId === 'mfaCloud' ? a.category === 'Cloud' : a.category !== 'Cloud'));
    if (relevant.some((a) => !answers[a.id]?.[m.question])) status = 'check';
  }
  return status;
}
