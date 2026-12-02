import { z } from 'zod';
import {
  AssetCategory,
  ControlKey,
  Id,
  RoleKey,
  ScopeHint,
  SupplierKind,
  Text,
  ZoneType,
  checkUnique,
} from './common';
import { AssetCeSchema } from './ce';

const Percent = z.number().min(0).max(100);

export const ZoneSchema = z.object({
  id: Id,
  type: ZoneType,
  name: Text,
  description: Text,
  /** % of the map canvas; auto-layout if missing. */
  map: z
    .object({ x: Percent, y: Percent, w: Percent.positive(), h: Percent.positive() })
    .refine((m) => m.x + m.w <= 100 && m.y + m.h <= 100, 'map rectangle must fit inside the canvas (0–100%)')
    .optional(),
});

export const FixOptionSchema = z.object({
  id: Id,
  label: Text,
  cost: z.number().int().min(0),
  verdict: z.enum(['best', 'acceptable', 'ineffective']),
  feedback: Text,
});

export const FindingSchema = z
  .object({
    id: Id,
    control: ControlKey,
    title: Text,
    detail: Text,
    severity: z.enum(['high', 'medium', 'low']),
    fixOptions: z.array(FixOptionSchema).min(2).max(3),
  })
  .superRefine((f, ctx) => {
    checkUnique(ctx, f.fixOptions, ['fixOptions'], 'fix option');
    const best = f.fixOptions.filter((o) => o.verdict === 'best').length;
    if (best !== 1) {
      ctx.addIssue({ code: 'custom', path: ['fixOptions'], message: `finding needs exactly one "best" fix option (found ${best})` });
    }
  });

export const AssetSchema = z.object({
  id: Id,
  zoneId: Id,
  name: Text,
  category: AssetCategory,
  description: Text,
  internetConnected: z.boolean(),
  ownerPersonId: Id.optional(),
  supplierIds: z.array(Id).optional(),
  scopeHint: ScopeHint,
  scopeRationale: Text,
  findings: z.array(FindingSchema),
  /** Optional: cloud service type and any Cyber Essentials control answered differently for this asset (content/ce-applicability.json). */
  ce: AssetCeSchema.optional(),
});

export const PersonSchema = z.object({
  id: Id,
  name: Text,
  jobTitle: Text,
  role: RoleKey,
  zoneId: Id,
  isBoardLevel: z.boolean().optional(),
});

export const SupplierSchema = z.object({
  id: Id,
  kind: SupplierKind,
  name: Text,
  service: Text,
  access: z.enum(['remoteSupport', 'onSite', 'cloudService', 'none']),
  assetIds: z.array(Id),
});

export const DataAssetSchema = z.object({
  id: Id,
  name: Text,
  type: z.enum(['design', 'productionProgram', 'customer', 'financial', 'employee', 'credential']),
  storedOnAssetIds: z.array(Id),
});

// ---------- Cyber Essentials Plus test state (Module C, SPEC §17) ----------
// Every check can link to a Module B finding ("assetId/findingId"). If Module B was played, the finding's fix
// decides the result (unfixed or ineffective = fail). If not, `defaultResult` applies: fail when a finding is
// linked, pass otherwise.

const FindingKeyRef = z.string().regex(/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/, 'finding must look like "assetId/findingId"');
export const PlusResult = z.enum(['pass', 'fail']);
/** How many of a device type's units carry the weakness when the check fails (default: about half for patching and malware, all for separation). */
const Check = { finding: FindingKeyRef.optional(), defaultResult: PlusResult.optional(), affectedUnits: z.number().int().min(1).max(50).optional() };
export const PLUS_DEVICE_KINDS = ['desktop', 'laptop', 'tablet', 'handheld', 'phone', 'server'] as const;

/** CEP-01: something reachable from the internet, as an external scan sees it. */
export const PlusServiceSchema = z.object({
  id: Id,
  name: Text,
  assetId: Id.optional(),
  /** What the scan shows when the weakness is fixed (or there never was one). */
  seenPass: Text,
  /** What the scan shows when the weakness is still there. Required when the check can fail. */
  seenFail: Text.optional(),
  ...Check,
});

export const PlusUpdateSchema = z.object({
  id: Id,
  title: Text,
  /** CVSS v3 base score, 0–10. */
  cvss: z.number().min(0).max(10),
  vendorRating: z.enum(['low', 'medium', 'high', 'critical']),
  daysAvailable: z.number().int().min(0),
  /** Software the vendor no longer supports (no updates at all): always a fail. */
  unsupported: z.boolean().optional(),
});

export const MalwareOutcome = z.enum(['blocked', 'delivered', 'opened']);

/** CEP-02, CEP-03 and CEP-05 for one in-scope end-user device type. Units: how many of them (from "(x3)"). */
export const PlusDeviceSchema = z.object({
  id: Id,
  assetId: Id,
  units: z.number().int().min(1).max(50),
  /** For grouping the sample by type and operating system; worked out from the name when missing. */
  kind: z.enum(PLUS_DEVICE_KINDS).optional(),
  os: Text.optional(),
  patching: z.object({ ...Check, updates: z.array(PlusUpdateSchema).min(1) }),
  malware: z.object({ ...Check, emailOnFail: MalwareOutcome, browserOnFail: MalwareOutcome }),
  separation: z.object({ ...Check, task: Text, seenPass: Text, seenFail: Text }),
});

/** CEP-04: signing in to one cloud service from an untrusted browser. */
export const PlusCloudSchema = z.object({
  id: Id,
  assetId: Id,
  /** Whether MFA was asked for when the check fails (at least one must be false). */
  normalPromptedOnFail: z.boolean(),
  adminPromptedOnFail: z.boolean(),
  ...Check,
});

export const PlusSchema = z
  .object({
    services: z.array(PlusServiceSchema).min(1),
    devices: z.array(PlusDeviceSchema).min(1),
    cloud: z.array(PlusCloudSchema),
    /** Units the assessor samples; generated from the number of units if missing. */
    sampleSize: z.number().int().min(1).optional(),
  })
  .superRefine((p, ctx) => {
    checkUnique(ctx, p.services, ['services'], 'service');
    checkUnique(ctx, p.devices, ['devices'], 'device');
    checkUnique(ctx, p.cloud, ['cloud'], 'cloud service');
    const canFail = (c: { finding?: string; defaultResult?: string }) => !!c.finding || c.defaultResult === 'fail';
    p.services.forEach((s, i) => {
      if (canFail(s) && !s.seenFail) ctx.addIssue({ code: 'custom', path: ['services', i, 'seenFail'], message: 'a service that can fail needs "seenFail"' });
    });
    p.devices.forEach((d, i) => {
      if (canFail(d.patching) && !d.patching.updates.some((u) => u.unsupported || ((u.cvss >= 7 || u.vendorRating === 'high' || u.vendorRating === 'critical') && u.daysAvailable > 14))) {
        ctx.addIssue({ code: 'custom', path: ['devices', i, 'patching', 'updates'], message: 'patching can fail but no update breaks the 14-day rule' });
      }
      if (canFail(d.malware) && d.malware.emailOnFail !== 'opened' && d.malware.browserOnFail !== 'opened') {
        ctx.addIssue({ code: 'custom', path: ['devices', i, 'malware'], message: 'malware can fail but neither test file is "opened"' });
      }
    });
    p.cloud.forEach((c, i) => {
      if (canFail(c) && c.normalPromptedOnFail && c.adminPromptedOnFail) ctx.addIssue({ code: 'custom', path: ['cloud', i], message: 'MFA can fail but both accounts are prompted' });
    });
  });

const companyFields = {
  id: Id,
  name: Text,
  tagline: Text,
  location: Text,
  headcount: z.number().int().positive(),
  description: Text,
  zones: z.array(ZoneSchema).min(1),
  assets: z.array(AssetSchema),
  people: z.array(PersonSchema),
  suppliers: z.array(SupplierSchema),
  dataAssets: z.array(DataAssetSchema),
  /** Module B readiness budget for this model; falls back to the default in content/essentials.json. */
  readinessBudget: z.number().int().positive().optional(),
  /** Cyber Essentials Plus test state for Module C (SPEC §17). Generated by the adapter when missing. */
  plus: PlusSchema.optional(),
  /** Extra fields from supplied JSON, kept rather than dropped (SPEC §6.3). */
  meta: z.record(z.string(), z.unknown()).optional(),
};

type CompanyShape = z.infer<z.ZodObject<typeof companyFields>>;

/** Cross-references every company model must satisfy (bundled or the user's own). */
function refineCompany(c: CompanyShape, ctx: z.RefinementCtx): void {
  checkUnique(ctx, c.zones, ['zones'], 'zone');
  checkUnique(ctx, c.assets, ['assets'], 'asset');
  checkUnique(ctx, c.people, ['people'], 'person');
  checkUnique(ctx, c.suppliers, ['suppliers'], 'supplier');
  checkUnique(ctx, c.dataAssets, ['dataAssets'], 'data asset');

  const zones = new Set(c.zones.map((z) => z.id));
  const people = new Set(c.people.map((p) => p.id));
  const suppliers = new Map(c.suppliers.map((s) => [s.id, s]));
  const assets = new Map(c.assets.map((a) => [a.id, a]));
  const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

  c.assets.forEach((a, i) => {
    if (!zones.has(a.zoneId)) bad(['assets', i, 'zoneId'], `unknown zone "${a.zoneId}"`);
    if (a.ownerPersonId && !people.has(a.ownerPersonId)) bad(['assets', i, 'ownerPersonId'], `unknown person "${a.ownerPersonId}"`);
    a.supplierIds?.forEach((sid, j) => {
      const s = suppliers.get(sid);
      if (!s) bad(['assets', i, 'supplierIds', j], `unknown supplier "${sid}"`);
      else if (!s.assetIds.includes(a.id)) bad(['assets', i, 'supplierIds', j], `supplier "${sid}" does not list asset "${a.id}" in its assetIds`);
    });
    checkUnique(ctx, a.findings, ['assets', i, 'findings'], 'finding');
  });
  c.people.forEach((p, i) => {
    if (!zones.has(p.zoneId)) bad(['people', i, 'zoneId'], `unknown zone "${p.zoneId}"`);
  });
  c.suppliers.forEach((s, i) =>
    s.assetIds.forEach((aid, j) => {
      const a = assets.get(aid);
      if (!a) bad(['suppliers', i, 'assetIds', j], `unknown asset "${aid}"`);
      else if (!a.supplierIds?.includes(s.id)) bad(['suppliers', i, 'assetIds', j], `asset "${aid}" does not list supplier "${s.id}" in its supplierIds`);
    }),
  );
  c.dataAssets.forEach((d, i) =>
    d.storedOnAssetIds.forEach((aid, j) => {
      if (!assets.has(aid)) bad(['dataAssets', i, 'storedOnAssetIds', j], `unknown asset "${aid}"`);
    }),
  );
  if (c.plus) {
    const checkFinding = (key: string | undefined, path: (string | number)[]) => {
      if (!key) return;
      const [aid, fid] = key.split('/');
      const a = assets.get(aid as string);
      if (!a || !a.findings.some((f) => f.id === fid)) bad(path, `unknown finding "${key}"`);
    };
    const checkAsset = (aid: string | undefined, path: (string | number)[]) => aid && !assets.has(aid) && bad(path, `unknown asset "${aid}"`);
    c.plus.services.forEach((s, i) => {
      checkAsset(s.assetId, ['plus', 'services', i, 'assetId']);
      checkFinding(s.finding, ['plus', 'services', i, 'finding']);
    });
    c.plus.devices.forEach((d, i) => {
      checkAsset(d.assetId, ['plus', 'devices', i, 'assetId']);
      (['patching', 'malware', 'separation'] as const).forEach((k) => checkFinding(d[k].finding, ['plus', 'devices', i, k, 'finding']));
    });
    c.plus.cloud.forEach((x, i) => {
      checkAsset(x.assetId, ['plus', 'cloud', i, 'assetId']);
      checkFinding(x.finding, ['plus', 'cloud', i, 'finding']);
    });
  }
}

/** Bundled company models (`/content`): always fictional. */
export const CompanySchema = z
  .object({ ...companyFields, isFictional: z.literal(true, { error: 'company models must be fictional (isFictional: true)' }) })
  .superRefine(refineCompany);

/**
 * A user's own company (SPEC §19): built in their browser, saved only on their device, never bundled.
 * Same rules as bundled models, but not fictional; ids start "my-" so they never clash with bundled models.
 */
export const OwnCompanySchema = z
  .object({
    ...companyFields,
    id: Id.refine((v) => v.startsWith('my-'), 'own company ids start with "my-"'),
    isFictional: z.literal(false),
  })
  .superRefine(refineCompany);

export type Zone = z.infer<typeof ZoneSchema>;
export type FixOption = z.infer<typeof FixOptionSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type Person = z.infer<typeof PersonSchema>;
export type Supplier = z.infer<typeof SupplierSchema>;
export type DataAsset = z.infer<typeof DataAssetSchema>;
/** Any company model the app can run: bundled (fictional) or the user's own. */
export type Company = z.infer<typeof CompanySchema> | z.infer<typeof OwnCompanySchema>;
export type Plus = z.infer<typeof PlusSchema>;
export type PlusService = z.infer<typeof PlusServiceSchema>;
export type PlusDevice = z.infer<typeof PlusDeviceSchema>;
export type PlusUpdate = z.infer<typeof PlusUpdateSchema>;
export type PlusCloud = z.infer<typeof PlusCloudSchema>;
