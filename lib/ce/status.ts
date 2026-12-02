/**
 * Current status of each Cyber Essentials control on one asset, from what the learner has done: Module B findings and
 * fixes (B2), "Your own company" readiness answers, and the statuses they set on the built-in readiness sheet (B5).
 * A gap links to the matching fix in B2 or the matching row in B5. Pure.
 */
import type { Asset, Company } from '@/lib/schema/company';
import type { CeApplicability } from '@/lib/schema/ce';
import type { CompanyProgress } from '@/lib/engine/progress';
import { chosenOption, findingKey } from '@/lib/engine/essentials';
import { checkKey } from '@/lib/danzell/checks';
import { controlsFor, type AssetControls, type ControlAnswer, type ControlKey } from './applicability';

export type CeStatusKind = 'met' | 'gap' | 'notChecked';
export type CeStatus = { kind: CeStatusKind; reason: string; link?: { href: string; label: string } };
/** The readiness questions of "Your own company" (content/own.json), just what's needed to read the answers. */
export type ReadinessQuestionRef = { id: string; control: ControlKey; appliesTo: string[]; short: string };

export const STATUS_MARK: Record<CeStatusKind, string> = { met: '✓', gap: '▲', notChecked: '○' };

export const b2Href = (assetId: string, findingId: string) => `/essentials/controls/#fix-${assetId}--${findingId}`;
export const b5Href = (checkId: string) => `/danzell/#chk-${checkId}`;

export function controlStatus(
  company: Company,
  asset: Asset,
  answer: ControlAnswer,
  progress: Pick<CompanyProgress, 'fixes' | 'danzell'>,
  questions: ReadinessQuestionRef[] = [],
): CeStatus | null {
  if (answer.level === 'notApplicable') return null;
  const findings = asset.findings.filter((f) => f.control === answer.control);
  if (findings.length) {
    const rows = findings.map((f) => ({ f, v: chosenOption({ asset, finding: f, key: findingKey(asset.id, f.id) }, progress.fixes)?.verdict }));
    const open = rows.filter((r) => r.v !== 'best' && !(/-check$/.test(r.f.id) && !r.v));
    if (open.length) {
      const r = open[0]!;
      const how = r.v === 'acceptable' ? 'partly fixed' : r.v === 'ineffective' ? 'the fix chosen would not work' : 'not fixed yet';
      return { kind: 'gap', reason: `${open.map((o) => o.f.title).join('; ')} (${how}).`, link: { href: b2Href(asset.id, r.f.id), label: 'Fix it in Module B (B2)' } };
    }
    const unsure = rows.filter((r) => r.v !== 'best');
    if (unsure.length) return { kind: 'notChecked', reason: `Not sure yet: ${unsure.map((u) => u.f.title).join('; ')}.`, link: { href: b2Href(asset.id, unsure[0]!.f.id), label: 'Check it in Module B (B2)' } };
    return { kind: 'met', reason: `Fixed in Module B: ${rows.map((r) => r.f.title).join('; ')}.` };
  }
  const saved = progress.danzell?.status ?? {};
  const gapRow = answer.sheet.find((id) => saved[checkKey(id)] === 'gap');
  if (gapRow) return { kind: 'gap', reason: 'Marked as a gap on the readiness sheet.', link: { href: b5Href(gapRow), label: 'Open the row on the readiness sheet (B5)' } };
  const answers = (company.meta as { readinessAnswers?: Record<string, Record<string, string>> } | undefined)?.readinessAnswers?.[asset.id];
  const qs = questions.filter((q) => q.control === answer.control && q.appliesTo.includes(asset.category));
  if (answers && qs.length && qs.every((q) => answers[q.id] === 'yes')) return { kind: 'met', reason: `You answered yes: ${qs.map((q) => q.short).join('; ')}.` };
  if (answer.sheet.length && answer.sheet.every((id) => saved[checkKey(id)] === 'ready')) return { kind: 'met', reason: 'Marked ready on the readiness sheet (B5).' };
  const first = answer.sheet[0];
  return {
    kind: 'notChecked',
    reason: 'No finding, answer or readiness sheet status for this yet.',
    ...(first ? { link: { href: b5Href(first), label: 'Check it on the readiness sheet (B5)' } } : {}),
  };
}

export type AssetCeView = AssetControls & { statuses: (CeStatus | null)[] };

/** Every asset's controls and their statuses, for the inspector, the 3D badges and the CE controls layer. */
export function ceView(company: Company, rules: CeApplicability, progress: Pick<CompanyProgress, 'fixes' | 'danzell' | 'scope'>, questions: ReadinessQuestionRef[] = []): Map<string, AssetCeView> {
  const out = new Map<string, AssetCeView>();
  for (const a of company.assets) {
    const c = controlsFor(company, a, rules, { scope: progress.scope[a.id] });
    out.set(a.id, { ...c, statuses: c.controls.map((x) => controlStatus(company, a, x, progress, questions)) });
  }
  return out;
}

export type CeBadge = { short: string; label: string; mark: string; text: string; tone: 'ok' | 'warn' | 'muted' | 'ink' };

/** Five small badges (or one "out of scope" badge) for an asset. Marks and words, never colour alone. */
export function ceBadges(v: AssetCeView): CeBadge[] {
  if (v.outOfScope) return [{ short: 'CE', label: 'Cyber Essentials', mark: '□', text: 'Out of scope', tone: 'muted' }];
  return v.controls.map((c, i) => {
    const s = v.statuses[i];
    if (c.level === 'notApplicable' || !s) return { short: c.short, label: c.label, mark: '–', text: 'Not applicable', tone: 'muted' };
    if (s.kind === 'met') return { short: c.short, label: c.label, mark: STATUS_MARK.met, text: 'Met', tone: 'ok' };
    if (s.kind === 'gap') return { short: c.short, label: c.label, mark: STATUS_MARK.gap, text: 'Gap', tone: 'warn' };
    if (c.level === 'check') return { short: c.short, label: c.label, mark: '?', text: 'Check with an adviser', tone: 'ink' };
    return { short: c.short, label: c.label, mark: STATUS_MARK.notChecked, text: 'Not checked yet', tone: 'ink' };
  });
}

/** "FW✓ SC▲ SU○ UA– MP?" for labels drawn as text (2D plan). */
export const badgeLine = (badges: CeBadge[]) => badges.map((b) => (b.short === 'CE' ? `□ ${b.text}` : `${b.short}${b.mark}`)).join(' ');
