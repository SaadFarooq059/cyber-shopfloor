/**
 * Company model adapter (SPEC §6.3).
 *
 * Takes company JSON as supplied by a content author (the shape in content/templates/company.template.json,
 * or the internal Company shape) and maps it to the internal `Company` type. Anything the simulation needs
 * but the supplied file lacks is filled with a sensible default, and every generated item is listed so it can
 * go into CONTENT_REVIEW.md. Unknown fields are kept in `meta`, never dropped.
 */
import { z } from 'zod';
import { CompanySchema, FindingSchema, OwnCompanySchema, type Company, type Finding } from '@/lib/schema/company';
import { ASSET_CATEGORIES, CONTROL_KEYS, ROLE_KEYS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import type { AssetCategory, ControlKey, RoleKey, ScopeHint, SupplierKind, ZoneType } from '@/lib/schema/common';
import { slugify } from '@/lib/engine/tokens';
import { withPlus } from './plusDefaults';
import { AssetCeSchema } from '@/lib/schema/ce';

export type AdapterResult = { company: Company; generated: string[]; warnings: string[] };

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined);
const safeId = (v: string) => v.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'item';

const ZONE_KEYWORDS: [RegExp, ZoneType][] = [
  [/cloud|remote|home work|online|saas/i, 'cloud'],
  [/customer site|field|on site|install|farm|outdoor/i, 'field'],
  [/store|warehouse|dispatch|logistic|goods in|despatch|yard/i, 'stores'],
  [/design|engineer|maintenance|workshop|technical|lab/i, 'engineering'],
  [/office|sales|finance|admin|hr|reception|accounts/i, 'office'],
  [/production|factory|floor|line|shop|plant|bakery|kitchen|assembly|manufactur/i, 'production'],
];

const SUPPLIER_KEYWORDS: [RegExp, SupplierKind][] = [
  [/\bit\b|managed it|msp|helpdesk|it support|network support/i, 'itProvider'],
  [/machine|vendor|equipment|oven|cnc|plc|maintenance contract/i, 'machineVendor'],
  [/haul|logistic|transport|delivery|courier|freight/i, 'logistics'],
  [/host|cloud|portal|software as|saas|platform/i, 'cloudHost'],
  [/material|steel|flour|ingredient|raw|timber|packag|supplies/i, 'materialsSupplier'],
];

const WEAKNESS_CONTROLS: [RegExp, ControlKey][] = [
  [/default/i, 'secureConfiguration'],
  [/firewall|\bports?\b|remote (access|desktop|admin)|open to the internet|exposed/i, 'firewalls'],
  [/update|patch|unsupported|out of date|outdated|end of life|no longer supported/i, 'securityUpdates'],
  [/anti-?virus|malware/i, 'malwareProtection'],
  [/mfa|multi-factor|2fa|admin|account|password|leaver|login|log in/i, 'userAccessControl'],
];

const FIX_TEMPLATES: Record<ControlKey, [string, string, string]> = {
  firewalls: [
    'Close or restrict the connection to approved sources only, and record who approved it',
    'Ask the supplier or IT provider whether it is still needed',
    'Leave it as it is for now',
  ],
  secureConfiguration: [
    'Change the setting or default, remove what is not needed, and record the change',
    'Make a note to fix it at the next maintenance visit',
    'Leave it: it has never caused a problem',
  ],
  securityUpdates: [
    'Install high-risk or critical updates within 14 days of release (or replace unsupported software), then check they installed',
    'Schedule the update for later in the quarter',
    'Leave it until it causes a problem',
  ],
  userAccessControl: [
    'Give each person their own account with only the access they need, remove unused accounts, and turn on MFA for every cloud service account',
    'Change the password and remind people not to share it',
    'Leave it: everyone knows everyone here',
  ],
  malwareProtection: [
    'Turn protection on, stop users switching it off, and check it is active on every device',
    'Turn it back on for the devices you know about',
    'Rely on staff being careful',
  ],
};

const SCOPE_RATIONALE: Record<ScopeHint, string> = {
  likelyInScope: 'Devices and services that connect to the internet and hold or handle business data are normally in scope.',
  likelyOutOfScope: 'Appears separate from the internet and business systems; confirm this before excluding it.',
  seekAdvice: 'How this connects, and who manages it, decides whether it is in scope: check against the current scheme rules.',
};

function defaultScope(category: AssetCategory, internet: boolean): ScopeHint {
  if (category === 'OT' || category === 'IoT') return 'seekAdvice';
  return internet ? 'likelyInScope' : 'seekAdvice';
}

function inferFrom<T>(table: [RegExp, T][], text: string, fallback: T): T {
  return table.find(([re]) => re.test(text))?.[1] ?? fallback;
}

/** Turns a free-text weakness (template `knownWeaknesses`) into a Module B finding with generic fix options. */
const MFA_RE = /mfa|multi-factor|2fa|two-factor/i;

export function findingFromWeakness(text: string, index: number): Finding {
  const control = inferFrom(WEAKNESS_CONTROLS, text, 'secureConfiguration' as ControlKey);
  const title0 = text.replace(/^optional:\s*/i, '').trim();
  if (MFA_RE.test(text)) {
    // CE v3.3: MFA on all cloud service accounts where available; partial MFA is an automatic fail.
    return {
      id: `f-gen-${index + 1}`,
      control: 'userAccessControl',
      title: title0.charAt(0).toUpperCase() + title0.slice(1),
      detail: `Reported in the company model: ${title0}.`,
      severity: 'high',
      fixOptions: [
        { id: 'x1', label: 'Turn on MFA for every account on every cloud service where it is available', cost: 2, verdict: 'best', feedback: 'Cyber Essentials requires MFA on all cloud service accounts where it is available. This closes the gap.' },
        { id: 'x2', label: 'Turn on MFA for managers and finance only', cost: 1, verdict: 'ineffective', feedback: 'Cyber Essentials requires MFA on all cloud service accounts where it is available. Leaving any users without it is an automatic fail.' },
        { id: 'x3', label: 'Ask staff to use stronger passwords instead', cost: 0, verdict: 'ineffective', feedback: 'Strong passwords help, but they do not replace MFA, which is required on cloud services.' },
      ],
    };
  }
  const [best, ok, bad] = FIX_TEMPLATES[control];
  const high = /mfa|admin|default|remote|unsupported|open to the internet|shared/i.test(text);
  const title = text.replace(/^optional:\s*/i, '').trim();
  return {
    id: `f-gen-${index + 1}`,
    control,
    title: title.charAt(0).toUpperCase() + title.slice(1),
    detail: `Reported in the company model: ${title}.`,
    severity: high || control === 'securityUpdates' ? 'high' : 'medium',
    fixOptions: [
      {
        id: 'x1',
        label: best,
        cost: high ? 2 : 1,
        verdict: 'best',
        feedback:
          control === 'securityUpdates'
            ? 'High-risk or critical updates must be installed within 14 days of release (operating systems, firmware and applications). Missing this is an automatic fail.'
            : 'Fixes the cause and leaves a record, which is what an assessor would look for.',
      },
      control === 'securityUpdates'
        ? { id: 'x2', label: ok, cost: 0, verdict: 'ineffective', feedback: 'Waiting past 14 days from release is an automatic fail for high-risk or critical updates.' }
        : { id: 'x2', label: ok, cost: high ? 1 : 0, verdict: 'acceptable', feedback: 'A step in the right direction, but the gap is still open.' },
      { id: 'x3', label: bad, cost: 0, verdict: 'ineffective', feedback: 'Nothing changes, so the risk stays.' },
    ],
  };
}

const KNOWN_TOP = new Set(['id', 'name', 'tagline', 'location', 'headcount', 'description', 'isFictional', 'zones', 'assets', 'people', 'suppliers', 'dataAssets', 'data', 'readinessBudget', 'plus', 'meta']);

export type AdaptOptions = {
  /**
   * The user's own company (SPEC §19), built in their browser: not fictional, id "my-…", validated with
   * OwnCompanySchema. Bundled models (the default) must be fictional.
   */
  own?: boolean;
};

/** Maps supplied company JSON to the internal Company. Throws if the result still isn't a valid Company. */
export function adaptCompany(raw: unknown, sourceName = 'supplied file', opts: AdaptOptions = {}): AdapterResult {
  const own = opts.own === true;
  const Schema = own ? OwnCompanySchema : CompanySchema;
  const direct = Schema.safeParse(raw);
  if (direct.success) {
    const p = withPlus(direct.data);
    return { company: Schema.parse(p.company), generated: p.generated, warnings: [] };
  }
  if (!isObj(raw)) throw new Error(`${sourceName}: company JSON must be an object`);

  const generated: string[] = [];
  const warnings: string[] = [];
  const gen = (msg: string) => generated.push(msg);

  const name = str(raw.name);
  if (!name) throw new Error(`${sourceName}: company "name" is required`);
  const rawId = str(raw.id);
  const id = own
    ? rawId?.startsWith('my-') ? safeId(rawId) : `my-${slugify(name).slice(0, 40) || 'company'}`
    : rawId ? safeId(rawId) : slugify(name).split('-').slice(0, 1).join('') || 'company';
  if (!rawId && !own) gen(`Company id "${id}" generated from the name.`);
  const description = str(raw.description) ?? (own ? `${name}: a manufacturer.` : `${name} is a fictional manufacturer.`);
  if (!str(raw.description)) gen('Company description was missing: placeholder added.');
  const tagline = str(raw.tagline) ?? (description.split(/(?<=\.)\s/)[0] ?? description).replace(/\.$/, '');
  if (!str(raw.tagline)) gen(`Tagline generated from the description: "${tagline}".`);
  const location = str(raw.location) ?? (own ? 'UK' : 'UK (fictional)');
  if (!str(raw.location)) gen(`Location was missing: set to "${location}".`);
  // Own companies without a headcount: the people they listed (never an invented number for a real business).
  const headcount = typeof raw.headcount === 'number' && raw.headcount > 0 ? Math.round(raw.headcount) : own ? Math.max(1, arr(raw.people).length) : 50;
  if (headcount !== raw.headcount) gen(`Headcount set to ${headcount}.`);
  if (raw.isFictional !== true && !own) gen('isFictional set to true: confirm this model is fictional and the names are not real registered companies.');

  const itemExtras: Record<string, Record<string, Raw>> = {};
  const keepExtras = (kind: string, itemId: string, item: Raw, known: string[]) => {
    const extra = Object.fromEntries(Object.entries(item).filter(([k]) => !known.includes(k)));
    if (Object.keys(extra).length) (itemExtras[kind] ??= {})[itemId] = extra;
  };

  // Zones
  const zones = arr(raw.zones).filter(isObj).map((z, i) => {
    const zid = safeId(str(z.id) ?? `z-${i + 1}`);
    const zname = str(z.name) ?? `Area ${i + 1}`;
    let type = oneOf(ZONE_TYPES, z.type);
    if (!type) {
      type = inferFrom(ZONE_KEYWORDS, `${zname} ${str(z.description) ?? ''}`, 'production' as ZoneType);
      gen(`Zone "${zname}": type "${type}" inferred from its name.`);
    }
    const zdesc = str(z.description) ?? zname;
    if (!str(z.description)) gen(`Zone "${zname}": description was missing.`);
    const map = isObj(z.map) && ['x', 'y', 'w', 'h'].every((k) => typeof (z.map as Raw)[k] === 'number') ? (z.map as { x: number; y: number; w: number; h: number }) : undefined;
    keepExtras('zones', zid, z, ['id', 'type', 'name', 'description', 'map']);
    return { id: zid, type, name: zname, description: zdesc, ...(map ? { map } : {}) };
  });
  if (!zones.length) throw new Error(`${sourceName}: at least one zone is required`);
  if (zones.some((z) => !('map' in z))) gen('Site map positions were missing for one or more zones: the factory view lays all zones out automatically.');
  const zoneIds = new Set(zones.map((z) => z.id));

  // People
  const people = arr(raw.people).filter(isObj).map((p, i) => {
    const pid = safeId(str(p.id) ?? `p-${i + 1}`);
    const pname = str(p.name) ?? `Person ${i + 1}`;
    let role = oneOf(ROLE_KEYS, p.role);
    if (!role) {
      role = 'allStaff' as RoleKey;
      gen(`Person "${pname}": role missing or unknown, set to "allStaff".`);
    }
    let zoneId = str(p.zoneId);
    if (!zoneId || !zoneIds.has(zoneId)) {
      zoneId = zones[0]?.id as string;
      gen(`Person "${pname}": zone missing or unknown, placed in "${zones[0]?.name}".`);
    }
    keepExtras('people', pid, p, ['id', 'name', 'jobTitle', 'role', 'zoneId', 'isBoardLevel']);
    return { id: pid, name: pname, jobTitle: str(p.jobTitle) ?? 'Staff member', role, zoneId, ...(p.isBoardLevel === true ? { isBoardLevel: true } : {}) };
  });
  if (!people.some((p) => p.isBoardLevel)) warnings.push('No board-level person: B3 declaration feedback will always ask for one.');
  const personIds = new Set(people.map((p) => p.id));

  // Suppliers (asset links are reconciled below)
  const suppliers = arr(raw.suppliers).filter(isObj).map((s, i) => {
    const sid = safeId(str(s.id) ?? `s-${i + 1}`);
    const sname = str(s.name) ?? `Supplier ${i + 1}`;
    const service = str(s.service) ?? 'Supplier';
    let kind = oneOf(SUPPLIER_KINDS, s.kind);
    if (!kind) {
      kind = inferFrom(SUPPLIER_KEYWORDS, `${sname} ${service}`, 'other' as SupplierKind);
      gen(`Supplier "${sname}": kind "${kind}" inferred from its name and service.`);
    }
    let access = oneOf(['remoteSupport', 'onSite', 'cloudService', 'none'] as const, s.access);
    if (!access) {
      access = 'none';
      gen(`Supplier "${sname}": access missing or unknown, set to "none".`);
    }
    keepExtras('suppliers', sid, s, ['id', 'kind', 'name', 'service', 'access', 'assetIds']);
    return { id: sid, kind, name: sname, service, access, assetIds: arr(s.assetIds).map(str).filter((x): x is string => !!x) };
  });
  const supplierIds = new Set(suppliers.map((s) => s.id));

  // Assets
  const assets = arr(raw.assets).filter(isObj).map((a, i) => {
    const aid = safeId(str(a.id) ?? `a-${i + 1}`);
    const aname = str(a.name) ?? `Device ${i + 1}`;
    let zoneId = str(a.zoneId);
    if (!zoneId || !zoneIds.has(zoneId)) {
      zoneId = zones[0]?.id as string;
      gen(`Asset "${aname}": zone missing or unknown, placed in "${zones[0]?.name}".`);
    }
    let category = oneOf(ASSET_CATEGORIES, a.category);
    if (!category) {
      category = 'IT';
      gen(`Asset "${aname}": category missing or unknown, set to "IT".`);
    }
    let internet = typeof a.internetConnected === 'boolean' ? a.internetConnected : undefined;
    if (internet === undefined) {
      internet = category !== 'OT';
      gen(`Asset "${aname}": internetConnected missing, assumed ${internet}.`);
    }
    const ownerRaw = str(a.ownerPersonId) ?? str(a.owner);
    if (ownerRaw && !personIds.has(ownerRaw)) warnings.push(`Asset "${aname}": owner "${ownerRaw}" is not a known person, ignored.`);
    const supRaw = [...arr(a.supplierIds), ...arr(a.suppliers)].map(str).filter((x): x is string => !!x);
    supRaw.filter((s) => !supplierIds.has(s)).forEach((s) => warnings.push(`Asset "${aname}": supplier "${s}" is not a known supplier, ignored.`));

    let scopeHint = oneOf(['likelyInScope', 'likelyOutOfScope', 'seekAdvice'] as const, a.scopeHint);
    if (!scopeHint) {
      scopeHint = defaultScope(category, internet);
      gen(`Asset "${aname}": scope hint "${scopeHint}" generated (${category}, ${internet ? 'internet connected' : 'not internet connected'}).`);
    }
    const scopeRationale = str(a.scopeRationale) ?? SCOPE_RATIONALE[scopeHint];
    if (!str(a.scopeRationale)) gen(`Asset "${aname}": scope rationale generated.`);

    let findings: Finding[] = [];
    const parsedFindings = arr(a.findings).length ? z.array(FindingSchema).safeParse(a.findings) : null;
    if (parsedFindings?.success) findings = parsedFindings.data;
    else {
      if (parsedFindings) warnings.push(`Asset "${aname}": supplied findings were not valid and were replaced.`);
      const weaknesses = arr(a.knownWeaknesses).map(str).filter((x): x is string => !!x && !/^optional:/i.test(x));
      findings = weaknesses.map(findingFromWeakness);
      findings.forEach((f) => gen(`Asset "${aname}": finding "${f.title}" generated from knownWeaknesses (control: ${f.control}, generic fix options).`));
    }

    const ceOf = (raw: unknown, name: string) => {
      if (raw === undefined) return null;
      const r = AssetCeSchema.safeParse(raw);
      if (r.success) return { ce: r.data };
      warnings.push(`Asset "${name}": "ce" (Cyber Essentials controls override) is not valid and was ignored.`);
      return null;
    };
    keepExtras('assets', aid, a, ['id', 'zoneId', 'name', 'category', 'description', 'internetConnected', 'ownerPersonId', 'owner', 'supplierIds', 'suppliers', 'scopeHint', 'scopeRationale', 'findings', 'ce']);
    return {
      id: aid,
      zoneId,
      name: aname,
      category,
      description: str(a.description) ?? aname,
      internetConnected: internet,
      ...(ownerRaw && personIds.has(ownerRaw) ? { ownerPersonId: ownerRaw } : {}),
      supplierIds: [...new Set(supRaw.filter((s) => supplierIds.has(s)))],
      scopeHint,
      scopeRationale,
      findings,
      ...(ceOf(a.ce, aname) ?? {}),
    };
  });
  const assetIds = new Set(assets.map((a) => a.id));

  // Reconcile supplier ↔ asset links in both directions.
  for (const s of suppliers) {
    s.assetIds = s.assetIds.filter((aid) => {
      if (!assetIds.has(aid)) warnings.push(`Supplier "${s.name}": asset "${aid}" is not a known asset, ignored.`);
      return assetIds.has(aid);
    });
    for (const a of assets) if (a.supplierIds.includes(s.id) && !s.assetIds.includes(a.id)) s.assetIds.push(a.id);
  }
  for (const a of assets) {
    for (const s of suppliers) if (s.assetIds.includes(a.id) && !a.supplierIds.includes(s.id)) a.supplierIds.push(s.id);
    if (!a.supplierIds.length) delete (a as { supplierIds?: string[] }).supplierIds;
  }

  // Data assets (template: `data` with `storedOn`)
  const dataTypes = ['design', 'productionProgram', 'customer', 'financial', 'employee', 'credential'] as const;
  const dataAssets = [...arr(raw.dataAssets), ...arr(raw.data)].filter(isObj).map((d, i) => {
    const did = safeId(str(d.id) ?? `d-${i + 1}`);
    const dname = str(d.name) ?? `Data ${i + 1}`;
    let type = oneOf(dataTypes, d.type);
    if (!type) {
      type = 'customer';
      gen(`Data "${dname}": type missing or unknown, set to "customer".`);
    }
    const stored = [...arr(d.storedOnAssetIds), ...arr(d.storedOn)].map(str).filter((x): x is string => !!x);
    stored.filter((x) => !assetIds.has(x)).forEach((x) => warnings.push(`Data "${dname}": asset "${x}" is not a known asset, ignored.`));
    keepExtras('dataAssets', did, d, ['id', 'name', 'type', 'storedOnAssetIds', 'storedOn']);
    return { id: did, name: dname, type, storedOnAssetIds: stored.filter((x) => assetIds.has(x)) };
  });

  // Keep everything we didn't map.
  const topExtras = Object.fromEntries(Object.entries(raw).filter(([k]) => !KNOWN_TOP.has(k)));
  const meta: Raw = { ...(isObj(raw.meta) ? raw.meta : {}), ...topExtras, importedFrom: sourceName, ...(own ? { ownCompany: true } : {}) };
  if (Object.keys(itemExtras).length) meta.itemExtras = itemExtras;

  const mapped = Schema.parse({
    id,
    name,
    tagline,
    location,
    headcount,
    description,
    isFictional: !own,
    zones,
    assets,
    people,
    suppliers,
    dataAssets,
    ...(typeof raw.readinessBudget === 'number' ? { readinessBudget: raw.readinessBudget } : {}),
    ...(isObj(raw.plus) ? { plus: raw.plus } : {}),
    meta,
  });
  // Cyber Essentials Plus state (Module C): generated from the findings when the supplied file has none.
  const withP = withPlus(mapped);
  withP.generated.forEach(gen);
  const company = Schema.parse(withP.company);

  if (!company.assets.some((a) => a.findings.length)) warnings.push('No Cyber Essentials findings: Module B B2 will have nothing to fix.');
  for (const control of CONTROL_KEYS) {
    if (!company.assets.some((a) => a.findings.some((f) => f.control === control))) warnings.push(`No findings for control "${control}": its readiness bar will show "no findings".`);
  }
  return { company, generated, warnings };
}
