import type { GameResult } from '@/lib/games/engine';
/**
 * Shapes of saved progress, plus derived views used by the factory, debrief and action sheets.
 * Kept free of React/Zustand so it can be unit tested.
 */
import type { Company } from '@/lib/schema/company';
import type { Scenario } from '@/lib/schema/scenario';
import type { ActionSheets } from '@/lib/schema/modules';
import { resolveScenario } from './tokens';
import type { PlusProgress } from './plus';
import { addEffects, emptyMeters, replay, scoreFlags, worstVerdict, type Action, type FlagTags, type Meters, type RunState } from './run';
import {
  assessableFindings,
  chosenOption,
  unresolvedFindings,
  type Fixes,
  type QuestionnaireAnswers,
  type ScopeAnswer,
} from './essentials';

export type ScenarioResult = { actions: Action[]; flagTags: FlagTags; completedAt: string };

export type AwarenessSheet = { behaviour: string; process: string; question: string; reportingRoute: string };
export type EssentialsSheet = { confirmedFact: string; gap: string; question: string; owner: string; targetDate: string };

export type CompanyProgress = {
  awareness: Record<string, ScenarioResult>;
  scope: Record<string, ScopeAnswer>;
  fixes: Fixes;
  questionnaire: QuestionnaireAnswers;
  sheets: { awareness?: AwarenessSheet; essentials?: EssentialsSheet };
  /** Module C. Optional: progress saved before Module C existed has none. */
  plus?: PlusProgress;
  /** Readiness report edits (SPEC §19.2): action plan owners, dates and done ticks. */
  report?: ReportEdits;
  /** Danzell readiness (SPEC §19.3): question numbers and sections (never the question text), notes, statuses. */
  danzell?: DanzellProgress;
  /** Awareness games: the latest result per game (G1–G6), kept in this browser only. */
  games?: Record<string, GameResult>;
};

export type PlanEdit = { owner?: string; date?: string; done?: boolean };
export type ReportEdits = { plan: Record<string, PlanEdit> };
/** notAssessed: information-only sections (Insurance); never chosen by the user. */
export type DanzellStatus = 'ready' | 'gap' | 'check' | 'notAssessed';
export type DanzellProgress = {
  fileName?: string;
  /** Question numbers found in the uploaded file and the section each maps to. */
  questions?: { n: string; section: string; autoFail?: string }[];
  /** Keyed by question number, or by section id in sections-only mode. */
  notes: Record<string, string>;
  /** The user's own status where they changed the suggested one. */
  status: Record<string, DanzellStatus>;
  /** Built-in readiness sheet: who owns each check and the target date (keyed chk:<id>). */
  owners?: Record<string, string>;
  dates?: Record<string, string>;
};

export { emptyCompanyProgress } from './shapes';

// ---------- Asset states for the 3D factory (SPEC §16) ----------

export type AssetState = 'compromised' | 'atRisk' | 'fixed';
export type AssetStatus = { state: AssetState; label: string; reasons: string[] };

export const STATE_LABELS: Record<AssetState, string> = { compromised: 'Compromised', atRisk: 'At risk', fixed: 'Fixed' };
const RANK: Record<AssetState, number> = { fixed: 0, atRisk: 1, compromised: 2 };

/** Assets a scenario touches in a company: its `affects` list, or every asset in its zone. */
export function affectedAssetIds(scenario: Scenario, company: Company): string[] {
  const zoneOf = (type: string) => company.zones.find((z) => z.type === type)?.id;
  if (!scenario.affects) {
    const zid = zoneOf(scenario.zoneType);
    return company.assets.filter((a) => a.zoneId === zid).map((a) => a.id);
  }
  const ids = new Set<string>();
  for (const aff of scenario.affects) {
    const zid = zoneOf(aff.zoneType);
    company.assets.filter((a) => a.zoneId === zid && aff.categories.includes(a.category)).forEach((a) => ids.add(a.id));
  }
  return [...ids];
}

export function runFor(scenario: Scenario, result: ScenarioResult): RunState {
  return replay(scenario, result.actions);
}

/** Combines Module A outcomes and Module B fixes into one state per asset (worst wins). */
export function assetStatuses(company: Company, scenarios: Scenario[], progress: CompanyProgress): Map<string, AssetStatus> {
  const out = new Map<string, AssetStatus>();
  const put = (assetId: string, state: AssetState, reason: string, label = STATE_LABELS[state]) => {
    const cur = out.get(assetId);
    if (!cur) out.set(assetId, { state, label, reasons: [reason] });
    else if (RANK[state] > RANK[cur.state]) out.set(assetId, { state, label, reasons: [reason, ...cur.reasons] });
    else cur.reasons.push(reason);
  };

  for (const scenario of scenarios) {
    const result = progress.awareness[scenario.id];
    if (!result) continue;
    const v = worstVerdict(runFor(scenario, result));
    if (!v) continue;
    const state: AssetState = v === 'risky' ? 'compromised' : v === 'acceptable' ? 'atRisk' : 'fixed';
    const label = state === 'fixed' ? 'Protected' : STATE_LABELS[state];
    const why = v === 'risky' ? 'a risky choice' : v === 'acceptable' ? 'an acceptable but not best choice' : 'the best choices';
    for (const id of affectedAssetIds(scenario, company)) put(id, state, `${scenario.id} “${scenario.title}”: ${why}`, label);
  }

  if (Object.keys(progress.fixes).length) {
    const byAsset = new Map<string, { fixed: number; partial: number; total: number }>();
    for (const ref of assessableFindings(company)) {
      const c = byAsset.get(ref.asset.id) ?? { fixed: 0, partial: 0, total: 0 };
      const v = chosenOption(ref, progress.fixes)?.verdict;
      c.total++;
      if (v === 'best') c.fixed++;
      if (v === 'acceptable') c.partial++;
      byAsset.set(ref.asset.id, c);
    }
    for (const [assetId, c] of byAsset) {
      if (c.fixed + c.partial === c.total) {
        put(assetId, 'fixed', `Cyber Essentials: ${c.partial ? 'all findings addressed (some partly)' : 'all findings fixed'}`, c.partial ? 'Fixed (partly)' : 'Fixed');
      } else put(assetId, 'atRisk', `Cyber Essentials: ${c.total - c.fixed - c.partial} of ${c.total} finding(s) unresolved`);
    }
  }
  return out;
}

// ---------- Awareness summary (debrief, SPEC §9) ----------

export type ScenarioSummary = {
  scenario: Scenario;
  run: RunState;
  flags: ReturnType<typeof scoreFlags>;
  completedAt: string;
};

export function awarenessSummaries(company: Company, scenarios: Scenario[], progress: CompanyProgress): ScenarioSummary[] {
  return scenarios
    .filter((s) => progress.awareness[s.id])
    .map((raw) => {
      const scenario = resolveScenario(raw, company);
      const result = progress.awareness[raw.id] as ScenarioResult;
      const run = replay(scenario, result.actions);
      return { scenario, run, flags: scoreFlags(scenario, result.flagTags, run.path), completedAt: result.completedAt };
    });
}

/** Combined damage across every completed scenario, capped at 100 per meter. */
export function sessionMeters(summaries: ScenarioSummary[]): Meters {
  return summaries.reduce((m, s) => addEffects(m, s.run.meters), emptyMeters());
}

/** The learning aid section with the most non-best decisions, plus any extra misses (ties: first seen). */
export function weakestRef(summaries: ScenarioSummary[], extra?: Map<string, number>): string | null {
  const counts = new Map<string, number>(extra);
  for (const s of summaries) {
    for (const d of s.run.decisions) if (d.verdict !== 'best') counts.set(d.learningAidRef, (counts.get(d.learningAidRef) ?? 0) + 1);
    for (const q of s.run.sequences) if (!q.correct) counts.set(q.learningAidRef, (counts.get(q.learningAidRef) ?? 0) + 1);
  }
  let best: string | null = null;
  let n = 0;
  for (const [ref, c] of counts) if (c > n) [best, n] = [ref, c];
  return best;
}

// ---------- Action sheet pre-fill (AW-06, CE-05) ----------

/** `gameMisses`: learning aid sections missed in the awareness games (they count alongside the incidents). */
export function prefillAwarenessSheet(summaries: ScenarioSummary[], text: ActionSheets['awareness'], gameMisses?: Map<string, number>): AwarenessSheet {
  const ref = weakestRef(summaries, gameMisses);
  return {
    behaviour: (ref && text.behaviourByRef[ref]) || text.defaultBehaviour,
    process: text.processSuggestion,
    question: text.questionSuggestion,
    reportingRoute: '',
  };
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
}

export function isoDatePlusDays(days: number, from: Date = new Date()): string {
  const d = new Date(from.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function prefillEssentialsSheet(
  company: Company,
  progress: CompanyProgress,
  text: ActionSheets['essentials'],
  today: Date = new Date(),
): EssentialsSheet {
  const scope = progress.scope;
  const confirmed = company.assets.find((a) => a.scopeHint === 'likelyInScope' && scope[a.id] === 'in');
  const uncertain = company.assets.find((a) => a.scopeHint === 'seekAdvice');
  const unresolved = unresolvedFindings(company, progress.fixes).sort(
    (a, b) => Number(b.finding.severity === 'high') - Number(a.finding.severity === 'high'),
  )[0];

  const gap = unresolved
    ? fill(text.gapFindingTemplate, { finding: unresolved.finding.title, asset: unresolved.asset.name })
    : uncertain
      ? fill(text.gapScopeTemplate, { asset: uncertain.name, rationale: uncertain.scopeRationale })
      : '';
  const ownerId = progress.questionnaire['q-scope']?.personId ?? progress.questionnaire['q-controls']?.personId;
  const owner = company.people.find((p) => p.id === ownerId);

  return {
    confirmedFact: confirmed ? fill(text.confirmedFactTemplate, { asset: confirmed.name, rationale: confirmed.scopeRationale }) : '',
    gap,
    question: uncertain ? fill(text.questionTemplate, { asset: uncertain.name }) : text.defaultQuestion,
    owner: owner ? `${owner.name} (${owner.jobTitle})` : '',
    targetDate: isoDatePlusDays(text.targetDays, today),
  };
}
