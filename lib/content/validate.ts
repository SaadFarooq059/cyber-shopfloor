import type { z } from 'zod';
import type { Company } from '@/lib/schema/company';
import type { Scenario } from '@/lib/schema/scenario';
import { missingForScenario, resolveScenario, tokenProblems } from '@/lib/engine/tokens';
import { overlappingFlags } from '@/lib/engine/run';

export type Issue = { file: string; message: string };

export function formatZodIssues(file: string, error: z.ZodError): Issue[] {
  return error.issues.map((i) => ({
    file,
    message: `${i.path.length ? i.path.join('.') + ': ' : ''}${i.message}`,
  }));
}

/** Learning aid refs used by a scenario (scenario-level, choices and sequence steps). */
export function scenarioRefIds(s: Scenario): string[] {
  const ids = [...s.learningAidRefs];
  for (const step of s.steps) {
    if (step.type === 'decision') ids.push(...step.choices.map((c) => c.learningAidRef));
    if (step.type === 'sequence') ids.push(step.learningAidRef);
  }
  return ids;
}

/** What a company model lacks for a scenario (SPEC §6.4): declared `requires` plus token needs. Empty = available. */
export function missingRequirements(s: Scenario, c: Company): string[] {
  return missingForScenario(s, c);
}

/** Cross-checks that need the scenario and the company together. */
export function scenarioCompanyProblems(s: Scenario, c: Company): string[] {
  const problems: string[] = [];
  const resolved = resolveScenario(s, c);
  for (const step of resolved.steps) {
    if (step.type !== 'message') continue;
    for (const f of step.redFlags ?? []) {
      if (!step.body.includes(f.quote)) problems.push(`step "${step.id}": red flag "${f.id}" is no longer an exact substring once tokens are filled in for "${c.id}"`);
    }
  }
  const missingText = JSON.stringify(resolved).match(/\[missing: [^\]]+\]/g);
  if (missingText) problems.push(`unresolved tokens for "${c.id}": ${[...new Set(missingText)].join(', ')}`);
  return problems;
}

/** Content problems inside one scenario that Zod can't see. */
export function scenarioProblems(s: Scenario): string[] {
  const problems = tokenProblems(s);
  for (const step of s.steps) {
    if (step.type === 'message' && step.redFlags) {
      const bad = overlappingFlags(step.body, step.redFlags);
      if (bad.length) problems.push(`step "${step.id}": red flags overlap (${bad.join(', ')})`);
    }
  }
  return problems;
}

/** "MFA" followed (in the same clause) by a word that limits who gets it, e.g. "Enforce MFA for finance only". */
const PARTIAL_MFA = /\b(mfa|multi-factor|two-factor|2fa)\b[^.;]*\b(only|some|managers?|finance|directors?|certain|admins?)\b/i;

/**
 * Company content rules from the current Cyber Essentials requirements (v3.3): MFA is required on all cloud
 * service accounts where available, so an "MFA for some users only" fix can never be better than ineffective.
 */
export function companyProblems(c: Company): string[] {
  const problems: string[] = [];
  for (const a of c.assets) {
    for (const f of a.findings) {
      for (const o of f.fixOptions) {
        if (PARTIAL_MFA.test(o.label) && o.verdict !== 'ineffective') {
          problems.push(`${a.id}/${f.id}/${o.id}: "${o.label}" offers MFA for some users only, so its verdict must be "ineffective" (MFA is required on all cloud service accounts)`);
        }
      }
    }
  }
  return problems;
}
