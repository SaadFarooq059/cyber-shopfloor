/**
 * What the module layers and the risk overlay show on the factory, per device and per area. Pure, from the company
 * model and saved progress, so the 3D and 2D views always agree.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetStatus, CompanyProgress } from '@/lib/engine/progress';
import { chosenOption, findingKey } from '@/lib/engine/essentials';
import { units } from '@/lib/engine/plus';

export type ScopeMark = 'in' | 'out' | 'advice';
export type AssetOverlay = {
  scope?: ScopeMark;
  /** Module B findings not fixed the best way yet. */
  openFindings: { id: string; title: string; severity: string }[];
  /** How many of this device's units the CE+ assessor sampled (original sample). */
  sampled: number;
};

export type RiskLevel = 'high' | 'medium' | 'low' | 'none';
export type ZoneRisk = { level: RiskLevel; score: number; reasons: string[] };

export const SCOPE_TEXT: Record<ScopeMark, { mark: string; text: string }> = {
  in: { mark: '■', text: 'In scope' },
  out: { mark: '□', text: 'Out of scope' },
  advice: { mark: '?', text: 'Check scope' },
};

export const RISK_TEXT: Record<RiskLevel, { mark: string; text: string }> = {
  high: { mark: '▲', text: 'High risk' },
  medium: { mark: '◆', text: 'Medium risk' },
  low: { mark: '✓', text: 'Low risk' },
  none: { mark: '–', text: 'No data yet' },
};

export function assetOverlays(company: Company, progress: CompanyProgress): Map<string, AssetOverlay> {
  const sample = new Set(progress.plus?.sample ?? []);
  const sampledBy = new Map<string, number>();
  for (const u of units(company)) if (sample.has(u.key)) sampledBy.set(u.assetId, (sampledBy.get(u.assetId) ?? 0) + 1);
  const out = new Map<string, AssetOverlay>();
  for (const a of company.assets) {
    const openFindings = a.findings
      .filter((f) => chosenOption({ asset: a, finding: f, key: findingKey(a.id, f.id) }, progress.fixes)?.verdict !== 'best')
      .map((f) => ({ id: f.id, title: f.title, severity: f.severity }));
    const scope = progress.scope[a.id] as ScopeMark | undefined;
    out.set(a.id, { ...(scope ? { scope } : {}), openFindings, sampled: sampledBy.get(a.id) ?? 0 });
  }
  return out;
}

/**
 * Risk per area from scenario results (compromised / at-risk devices) and open Module B findings. A rough guide for
 * the overlay, always shown with a word and a pattern as well as a tint.
 */
export function zoneRisks(company: Company, statuses: Map<string, AssetStatus>, overlays: Map<string, AssetOverlay>): Map<string, ZoneRisk> {
  const sev: Record<string, number> = { high: 3, medium: 2, low: 1 };
  const out = new Map<string, ZoneRisk>();
  for (const z of company.zones) {
    const assets = company.assets.filter((a) => a.zoneId === z.id);
    let score = 0;
    const reasons: string[] = [];
    let anyData = false;
    for (const a of assets) {
      const st = statuses.get(a.id);
      if (st) {
        anyData = true;
        if (st.state === 'compromised') {
          score += 6;
          reasons.push(`${a.name}: compromised`);
        } else if (st.state === 'atRisk') {
          score += 3;
          reasons.push(`${a.name}: at risk`);
        }
      }
      const open = overlays.get(a.id)?.openFindings ?? [];
      if (a.findings.length) anyData = true;
      for (const f of open) score += sev[f.severity] ?? 1;
      if (open.length) reasons.push(`${a.name}: ${open.length} open finding${open.length === 1 ? '' : 's'}`);
    }
    const level: RiskLevel = !anyData ? 'none' : score >= 9 ? 'high' : score >= 4 ? 'medium' : 'low';
    out.set(z.id, { level, score, reasons });
  }
  return out;
}

/** Initials for a person marker: from the name, else the job title. */
export function initials(name: string, jobTitle?: string): string {
  const src = (name || jobTitle || '?').replace(/\(.*?\)/g, '').trim();
  const parts = src.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  if (!parts.length) return '?';
  return ((parts[0]![0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '')).toUpperCase();
}
