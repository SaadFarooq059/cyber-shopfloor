/**
 * Module B scoring (SPEC §8, §9): scope feedback, readiness per control, budget, questionnaire checks.
 * Reads assets and findings straight from the selected company model, so it adapts to any company.
 */
import type { Asset, Company, Finding } from '@/lib/schema/company';
import type { ControlKey } from '@/lib/schema/common';
import { CONTROL_KEYS } from '@/lib/schema/keys';
import type { Essentials } from '@/lib/schema/modules';

export type ScopeAnswer = 'in' | 'out' | 'advice';
export type ScopeVerdict = 'best' | 'acceptable' | 'incorrect';

export const SCOPE_LABELS: Record<ScopeAnswer, string> = {
  in: 'In scope',
  out: 'Out of scope',
  advice: 'Check / seek advice',
};

/** Feedback for one B1 placement (SPEC §8 B1). */
export function scopeVerdict(asset: Asset, answer: ScopeAnswer): { verdict: ScopeVerdict; message: string } {
  const r = asset.scopeRationale;
  switch (asset.scopeHint) {
    case 'seekAdvice':
      return answer === 'advice'
        ? { verdict: 'best', message: `Right to check. ${r}` }
        : { verdict: 'acceptable', message: `Acceptable — but confirm against the scheme rules. ${r}` };
    case 'likelyInScope':
      if (answer === 'in') return { verdict: 'best', message: r };
      if (answer === 'advice') return { verdict: 'acceptable', message: `Checking is never wrong, but this one is normally in scope. ${r}` };
      return { verdict: 'incorrect', message: `This is normally in scope. ${r}` };
    case 'likelyOutOfScope':
      if (answer === 'out') return { verdict: 'best', message: r };
      if (answer === 'advice') return { verdict: 'acceptable', message: `Checking is never wrong, but this one is normally out of scope. ${r}` };
      return { verdict: 'acceptable', message: `Including it does no harm, but it is normally out of scope. ${r}` };
  }
}

export type FindingRef = { asset: Asset; finding: Finding; key: string };

export function findingKey(assetId: string, findingId: string): string {
  return `${assetId}/${findingId}`;
}

/** Findings that count towards readiness: those on assets that aren't normally out of scope. */
export function assessableFindings(company: Company): FindingRef[] {
  return company.assets
    .filter((a) => a.scopeHint !== 'likelyOutOfScope')
    .flatMap((asset) => asset.findings.map((finding) => ({ asset, finding, key: findingKey(asset.id, finding.id) })));
}

export type Fixes = Record<string, string>; // findingKey → fix option id

export function chosenOption(ref: FindingRef, fixes: Fixes) {
  const id = fixes[ref.key];
  return id ? ref.finding.fixOptions.find((o) => o.id === id) : undefined;
}

/** Readiness budget: the company's own, else a share of the cost of fixing everything the best way (rounded down). */
export function budgetFor(company: Company, essentials: Pick<Essentials, 'defaultBudgetShareOfBest'>): number {
  return company.readinessBudget ?? Math.floor(costOfAllBest(company) * essentials.defaultBudgetShareOfBest);
}

export function budgetUsed(company: Company, fixes: Fixes): number {
  return assessableFindings(company).reduce((sum, ref) => sum + (chosenOption(ref, fixes)?.cost ?? 0), 0);
}

/** Cost of the best option for every finding: tells the trainer whether the budget forces trade-offs. */
export function costOfAllBest(company: Company): number {
  return assessableFindings(company).reduce((sum, ref) => sum + (ref.finding.fixOptions.find((o) => o.verdict === 'best')?.cost ?? 0), 0);
}

/** Whether choosing `optionId` for this finding would stay within budget. */
export function canAfford(company: Company, fixes: Fixes, budget: number, key: string, optionId: string): boolean {
  const ref = assessableFindings(company).find((r) => r.key === key);
  const option = ref?.finding.fixOptions.find((o) => o.id === optionId);
  if (!ref || !option) return false;
  const current = chosenOption(ref, fixes)?.cost ?? 0;
  return budgetUsed(company, fixes) - current + option.cost <= budget;
}

export type ControlReadiness = {
  control: ControlKey;
  total: number;
  best: number;
  acceptable: number;
  /** 0–100, or null when this company model has no findings for the control. */
  percent: number | null;
};

/** Per control: % of in-scope findings fixed with a best option; acceptable = half credit (SPEC §9). */
export function controlReadiness(company: Company, fixes: Fixes): ControlReadiness[] {
  const refs = assessableFindings(company);
  return CONTROL_KEYS.map((control) => {
    const mine = refs.filter((r) => r.finding.control === control);
    let best = 0;
    let acceptable = 0;
    for (const r of mine) {
      const v = chosenOption(r, fixes)?.verdict;
      if (v === 'best') best++;
      if (v === 'acceptable') acceptable++;
    }
    const percent = mine.length ? Math.round(((best + acceptable / 2) / mine.length) * 100) : null;
    return { control, total: mine.length, best, acceptable, percent };
  });
}

/** Findings with no fix chosen or only an ineffective one. */
export function unresolvedFindings(company: Company, fixes: Fixes): FindingRef[] {
  return assessableFindings(company).filter((r) => {
    const v = chosenOption(r, fixes)?.verdict;
    return v !== 'best' && v !== 'acceptable';
  });
}

export type QuestionnaireAnswer = { personId?: string; evidence: string[] };
export type QuestionnaireAnswers = Record<string, QuestionnaireAnswer>;

export type SectionCheck = {
  sectionId: string;
  personOk: boolean;
  messages: { tone: 'good' | 'warn'; text: string }[];
};

/** B3 feedback per section (SPEC §8 B3). */
export function checkQuestionnaire(company: Company, essentials: Essentials, answers: QuestionnaireAnswers): SectionCheck[] {
  const options = new Map(essentials.questionnaire.evidenceOptions.map((o) => [o.id, o]));
  return essentials.questionnaire.sections.map((section) => {
    const a = answers[section.id] ?? { evidence: [] };
    const messages: SectionCheck['messages'] = [];
    const person = company.people.find((p) => p.id === a.personId);
    let personOk = !!person;
    if (!person) messages.push({ tone: 'warn', text: 'Choose who is responsible for this section.' });
    else if (section.requiresBoardLevel && !person.isBoardLevel) {
      personOk = false;
      messages.push({ tone: 'warn', text: section.boardLevelFeedback ?? 'This section needs a board-level person.' });
    } else messages.push({ tone: 'good', text: `${person.name} (${person.jobTitle}) is a sensible owner.` });

    const chosen = a.evidence.map((id) => options.get(id)).filter((o) => o !== undefined);
    for (const o of chosen) if (o.strength === 'weak') messages.push({ tone: 'warn', text: o.feedback });
    if (chosen.length === 0) messages.push({ tone: 'warn', text: 'Choose at least one piece of evidence they would check.' });
    else if (!chosen.some((o) => section.goodEvidence.includes(o.id))) {
      const good = section.goodEvidence.map((id) => options.get(id)?.label).filter(Boolean).join(', ');
      messages.push({ tone: 'warn', text: `Stronger evidence for this section: ${good}.` });
    } else if (!chosen.some((o) => o.strength === 'weak')) messages.push({ tone: 'good', text: 'Good: that evidence can be checked rather than assumed.' });

    return { sectionId: section.id, personOk, messages };
  });
}

/** Learning aid section for each control (SPEC §3). */
export const CONTROL_REFS: Record<ControlKey, string> = {
  firewalls: 'CE-03-FW',
  secureConfiguration: 'CE-03-SC',
  securityUpdates: 'CE-03-SU',
  userAccessControl: 'CE-03-UA',
  malwareProtection: 'CE-03-MP',
};
