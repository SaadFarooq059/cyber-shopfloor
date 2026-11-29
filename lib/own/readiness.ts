/**
 * Readiness answers → Module B findings for the user's own company (SPEC §19). "No" gives the question's finding
 * and fix options; "Not sure" gives a "check this" finding; "Yes" (or no answer) gives none. Wording comes from
 * content/own.json. Pure: unit tested, and used by the builder before the company adapter runs.
 */
import type { AssetCategory } from '@/lib/schema/common';
import type { Finding } from '@/lib/schema/company';
import type { OwnContent, ReadinessQuestion } from '@/lib/schema/own';
import type { Answer, Readiness } from './types';

export function questionsFor(category: AssetCategory, own: Pick<OwnContent, 'questions'>): ReadinessQuestion[] {
  return own.questions.filter((q) => q.appliesTo.includes(category));
}

const withIds = (fixes: OwnContent['unsure']['fixes']) => fixes.map((f, i) => ({ ...f, id: `x${i + 1}` }));

export function findingFor(q: ReadinessQuestion, answer: Answer | undefined, own: Pick<OwnContent, 'unsure'>): Finding | null {
  if (answer === 'no') {
    return { id: `f-${q.id}`, control: q.control, title: q.no.title, detail: q.no.detail, severity: q.severity, fixOptions: withIds(q.fixes) };
  }
  if (answer === 'unsure') {
    return {
      id: `f-${q.id}-check`,
      control: q.control,
      title: `${own.unsure.titlePrefix} ${q.text}`,
      detail: own.unsure.detail,
      severity: q.severity === 'high' ? 'medium' : 'low',
      fixOptions: withIds(own.unsure.fixes),
    };
  }
  return null;
}

/** Findings for one asset from its answers. */
export function findingsFor(category: AssetCategory, answers: Record<string, Answer> | undefined, own: Pick<OwnContent, 'questions' | 'unsure'>): Finding[] {
  return questionsFor(category, own)
    .map((q) => findingFor(q, answers?.[q.id], own))
    .filter((f): f is Finding => !!f);
}

/** How many applicable questions are answered, for progress display. */
export function answeredCount(assets: { id: string; category: AssetCategory }[], readiness: Readiness, own: Pick<OwnContent, 'questions'>): { answered: number; total: number } {
  let answered = 0;
  let total = 0;
  for (const a of assets) {
    for (const q of questionsFor(a.category, own)) {
      total++;
      if (readiness[a.id]?.[q.id]) answered++;
    }
  }
  return { answered, total };
}

/** The question a finding came from (own companies only), so reports can flag automatic-fail topics. */
export function questionForFinding(findingId: string, own: Pick<OwnContent, 'questions'>): ReadinessQuestion | undefined {
  const m = /^f-(.+?)(-check)?$/.exec(findingId);
  return m ? own.questions.find((q) => q.id === m[1]) : undefined;
}
