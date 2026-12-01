/**
 * "Which Cyber Essentials controls apply?" for one asset: the rules in content/ce-applicability.json by category,
 * then the adjustments that match the asset (internet connection, supplier remote access, cloud service type), then
 * any per-asset override in the company JSON (asset.ce). Machines and sensors (OT, IoT) never get a definitive answer:
 * their level is always "check with an adviser", whatever an adjustment or override says. Pure, no Zod.
 */
import type { Asset, Company } from '@/lib/schema/company';
import type { CeApplicability } from '@/lib/schema/ce';
import { ADVISER_CATEGORIES, CONTROL_KEYS } from '@/lib/schema/keys';

export type ControlKey = (typeof CONTROL_KEYS)[number];
export type CeLevel = 'applies' | 'partly' | 'notApplicable' | 'check';
export type ServiceType = 'SaaS' | 'PaaS' | 'IaaS';

export type ControlAnswer = {
  control: ControlKey;
  label: string;
  short: string;
  danzell: string;
  level: CeLevel;
  why: string;
  checks: string[];
  /** Built-in readiness sheet rows (B5) this answer relates to. */
  sheet: string[];
  resources: string[];
  /** Cloud services: who implements it (NCSC v3.3 Table 1), in words. */
  who?: string;
  /** Where the answer came from: the rules, or this asset's own override. */
  source: 'rules' | 'override';
};

export type AssetControls = {
  assetId: string;
  /** Set when the asset is out of scope: the controls are not assessed. */
  outOfScope: null | { by: 'decision' | 'hint'; machine: boolean };
  serviceType?: ServiceType;
  /** Who is responsible for what, for a cloud service. */
  who?: string;
  /** Cloud services: your organisation is always responsible for making sure each control is in place. */
  cloudNote?: string;
  controls: ControlAnswer[];
};

export const isAdviserCategory = (c: string) => (ADVISER_CATEGORIES as readonly string[]).includes(c);

/** "Office PCs (x6)" → { noun: "PC", many: true }. */
export function nounFor(asset: Pick<Asset, 'name' | 'category'>, rules: Pick<CeApplicability, 'nouns' | 'categoryNouns'>): { noun: string; many: boolean } {
  const many = /\(x\s*\d+\)/i.test(asset.name);
  const hit = rules.nouns.find((n) => new RegExp(n.match, 'i').test(asset.name));
  return { noun: hit?.noun ?? rules.categoryNouns[asset.category], many };
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function controlsFor(
  company: Company,
  asset: Asset,
  rules: CeApplicability,
  opts: { scope?: string } = {},
): AssetControls {
  const linked = company.suppliers.filter((s) => s.assetIds.includes(asset.id) || asset.supplierIds?.includes(s.id));
  const remote = linked.find((s) => s.access === 'remoteSupport');
  const provider = linked.find((s) => s.access === 'cloudService' || s.kind === 'cloudHost');
  const serviceType = asset.category === 'Cloud' ? asset.ce?.serviceType : undefined;
  const { noun, many } = nounFor(asset, rules);
  const tokens: Record<string, string> = {
    This: `${many ? 'Each' : 'This'} ${noun}`,
    this: `${many ? 'each' : 'this'} ${noun}`,
    noun,
    supplier: remote?.name ?? 'The supplier',
    provider: provider?.name ?? 'the provider',
    type: serviceType ? lowerFirst(rules.serviceTypes[serviceType].label) : 'a cloud service',
  };
  const fill = (s: string) => {
    const out = s.replace(/\{(\w+)\}/g, (_, k: string) => tokens[k] ?? `{${k}}`);
    return out.charAt(0).toUpperCase() + out.slice(1);
  };
  const adviser = isAdviserCategory(asset.category);
  const matches = rules.adjustments.filter((a) => {
    const w = a.when;
    if (w.categories && !w.categories.includes(asset.category)) return false;
    if (w.internetConnected !== undefined && w.internetConnected !== asset.internetConnected) return false;
    if (w.remoteSupplier !== undefined && w.remoteSupplier !== !!remote) return false;
    if (w.serviceType && !(serviceType && w.serviceType.includes(serviceType))) return false;
    return true;
  });

  const controls = rules.controls.map((c): ControlAnswer => {
    const base = rules.categories[asset.category].controls[c.id];
    let level: CeLevel = base.level;
    let why = base.why;
    let checks = [...base.checks];
    let source: ControlAnswer['source'] = 'rules';
    let who = base.who;
    for (const a of matches) {
      const adj = a.controls[c.id];
      if (!adj) continue;
      if (adj.level) level = adj.level;
      if (adj.why) why = adj.why;
      if (adj.checks) checks = [...adj.checks];
      if (adj.addChecks) checks = [...adj.addChecks, ...checks];
      if (adj.who) who = adj.who;
    }
    const own = asset.ce?.controls?.[c.id];
    if (own) {
      source = 'override';
      if (own.level) level = own.level;
      if (own.why) why = own.why;
      if (own.checks) checks = [...own.checks];
    }
    // Never a definitive answer for machines and sensors.
    if (adviser) level = 'check';
    return {
      control: c.id,
      label: c.label,
      short: c.short,
      danzell: c.danzell,
      level,
      why: fill(why),
      checks: [...new Set(checks.map(fill))].slice(0, 3),
      sheet: base.sheet,
      ...(who && asset.category === 'Cloud' ? { who: rules.responsibility[who] } : {}),
      resources: c.resources,
      source,
    };
  });

  const decision = opts.scope;
  const outOfScope = decision === 'out' ? { by: 'decision' as const, machine: adviser } : !decision && asset.scopeHint === 'likelyOutOfScope' ? { by: 'hint' as const, machine: adviser } : null;
  return {
    assetId: asset.id,
    outOfScope,
    ...(serviceType ? { serviceType, who: rules.serviceTypes[serviceType].who } : {}),
    ...(asset.category === 'Cloud' ? { cloudNote: rules.cloudNote } : {}),
    controls,
  };
}
