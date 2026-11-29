/**
 * Scenario tokens and casting (SPEC §6.4).
 *
 * Scenario text never names a company, person or supplier. It uses tokens such as
 * `{{supplier:materialsSupplier.name}}` which are resolved from the selected company model:
 * the first matching zone / supplier / person / asset in the company JSON is "cast" in the role.
 */
import type { Company, Person } from '@/lib/schema/company';
import { ASSET_CATEGORIES, ROLE_KEYS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import type { AssetCategory, RoleKey, SupplierKind, ZoneType } from '@/lib/schema/common';
import type { Scenario } from '@/lib/schema/scenario';

export type Token =
  | { entity: 'company'; field: 'name' | 'slug' }
  | { entity: 'zone'; key: ZoneType; field: 'name' }
  | { entity: 'supplier'; key: SupplierKind; field: 'name' | 'slug' | 'service' }
  | { entity: 'person'; key: RoleKey | 'board'; field: 'name' | 'firstName' | 'jobTitle' }
  | { entity: 'asset'; key: AssetCategory; field: 'name' };

export type Requirements = {
  zoneTypes: ZoneType[];
  supplierKinds: SupplierKind[];
  roles: RoleKey[];
  assetCategories: AssetCategory[];
  boardLevel: boolean;
};

const TOKEN_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;

const FIELDS = {
  company: ['name', 'slug'],
  zone: ['name'],
  supplier: ['name', 'slug', 'service'],
  person: ['name', 'firstName', 'jobTitle'],
  asset: ['name'],
} as const;

const KEYS: Record<Exclude<Token['entity'], 'company'>, readonly string[]> = {
  zone: ZONE_TYPES,
  supplier: SUPPLIER_KINDS,
  person: [...ROLE_KEYS, 'board'],
  asset: ASSET_CATEGORIES,
};

/** Parses the inside of a `{{...}}` token. Returns null for anything that isn't a known token. */
export function parseToken(raw: string): Token | null {
  const m = /^(company|zone|supplier|person|asset)(?::([A-Za-z]+))?\.([A-Za-z]+)$/.exec(raw.trim());
  if (!m) return null;
  const [, entity, key, field] = m as unknown as [string, Token['entity'], string | undefined, string];
  if (!(FIELDS[entity] as readonly string[]).includes(field)) return null;
  if (entity === 'company') return key === undefined ? ({ entity, field } as Token) : null;
  if (key === undefined || !KEYS[entity].includes(key)) return null;
  return { entity, key, field } as Token;
}

/** Every `{{...}}` token in a string (raw inner text). */
export function findTokens(text: string): string[] {
  return [...text.matchAll(TOKEN_RE)].map((m) => m[1] ?? '');
}

/** Every token used anywhere in a value (deep). */
export function collectTokens(value: unknown): string[] {
  const out: string[] = [];
  deepStrings(value, (s) => {
    out.push(...findTokens(s));
    return s;
  });
  return out;
}

/** What a company model must contain for these tokens to resolve. */
export function tokenRequirements(tokens: string[]): Requirements {
  const req: Requirements = { zoneTypes: [], supplierKinds: [], roles: [], assetCategories: [], boardLevel: false };
  const add = <T>(list: T[], v: T) => !list.includes(v) && list.push(v);
  for (const raw of tokens) {
    const t = parseToken(raw);
    if (!t) continue;
    if (t.entity === 'zone') add(req.zoneTypes, t.key);
    if (t.entity === 'supplier') add(req.supplierKinds, t.key);
    if (t.entity === 'asset') add(req.assetCategories, t.key);
    if (t.entity === 'person') {
      if (t.key === 'board') req.boardLevel = true;
      else add(req.roles, t.key);
    }
  }
  return req;
}

/** Display name without the "(fictional)" marker used in company JSON, so narrative text reads naturally. */
export function displayName(name: string): string {
  return name.replace(/\s*\(fictional\)\s*$/i, '').trim();
}

export function slugify(name: string): string {
  return displayName(name)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function firstName(p: Person): string {
  return displayName(p.name).split(/\s+/)[0] ?? p.name;
}

/** Resolves one token against a company. Undefined if the company has nothing to cast in that role. */
export function resolveToken(raw: string, company: Company): string | undefined {
  const t = parseToken(raw);
  if (!t) return undefined;
  switch (t.entity) {
    case 'company':
      return t.field === 'name' ? displayName(company.name) : slugify(company.name);
    case 'zone': {
      const z = company.zones.find((x) => x.type === t.key);
      return z && z.name;
    }
    case 'supplier': {
      const s = company.suppliers.find((x) => x.kind === t.key);
      if (!s) return undefined;
      if (t.field === 'slug') return slugify(s.name);
      if (t.field === 'service') return s.service;
      return displayName(s.name);
    }
    case 'person': {
      const p = t.key === 'board' ? company.people.find((x) => x.isBoardLevel) : company.people.find((x) => x.role === t.key);
      if (!p) return undefined;
      if (t.field === 'jobTitle') return p.jobTitle;
      if (t.field === 'firstName') return firstName(p);
      return displayName(p.name);
    }
    case 'asset': {
      const a = company.assets.find((x) => x.category === t.key);
      return a && a.name;
    }
  }
}

/** Replaces every token in a string. Unresolvable tokens become a visible `[missing: …]` marker. */
export function resolveText(text: string, company: Company): string {
  return text.replace(TOKEN_RE, (_, raw: string) => resolveToken(raw, company) ?? `[missing: ${raw.trim()}]`);
}

function deepStrings(value: unknown, fn: (s: string) => string): unknown {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => deepStrings(v, fn));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepStrings(v, fn)]));
  }
  return value;
}

/** A copy of the scenario with every token resolved for this company. */
export function resolveScenario(scenario: Scenario, company: Company): Scenario {
  return deepStrings(scenario, (s) => resolveText(s, company)) as Scenario;
}

/**
 * What a company model lacks for a scenario: its declared `requires` plus anything its tokens need
 * (SPEC §6.4). Empty = the scenario is available for this company.
 */
export function missingForScenario(scenario: Scenario, company: Company): string[] {
  const fromTokens = tokenRequirements(collectTokens(scenario));
  const r = scenario.requires;
  const zoneTypes = new Set([...(r.zoneTypes ?? []), ...fromTokens.zoneTypes, scenario.zoneType]);
  const supplierKinds = new Set([...(r.supplierKinds ?? []), ...fromTokens.supplierKinds]);
  const roles = new Set([...(r.roles ?? []), ...fromTokens.roles]);
  const cats = new Set([...(r.assetCategories ?? []), ...fromTokens.assetCategories]);
  const missing: string[] = [];
  zoneTypes.forEach((t) => !company.zones.some((z) => z.type === t) && missing.push(`zone type "${t}"`));
  supplierKinds.forEach((k) => !company.suppliers.some((s) => s.kind === k) && missing.push(`supplier kind "${k}"`));
  roles.forEach((role) => !company.people.some((p) => p.role === role) && missing.push(`person with role "${role}"`));
  cats.forEach((c) => !company.assets.some((a) => a.category === c) && missing.push(`asset category "${c}"`));
  if (fromTokens.boardLevel && !company.people.some((p) => p.isBoardLevel)) missing.push('a board-level person');
  return missing;
}

/** Content problems with a scenario's tokens: unknown tokens, and tokens whose needs aren't declared in `requires`. */
export function tokenProblems(scenario: Scenario): string[] {
  const problems: string[] = [];
  const tokens = collectTokens(scenario);
  for (const raw of new Set(tokens)) if (!parseToken(raw)) problems.push(`unknown token "{{${raw}}}"`);
  const need = tokenRequirements(tokens);
  const r = scenario.requires;
  const undeclared = (label: string, used: string[], declared: string[] = []) =>
    used.filter((u) => !declared.includes(u)).forEach((u) => problems.push(`uses a ${label} "${u}" token but requires.${label === 'zone type' ? 'zoneTypes' : label === 'supplier kind' ? 'supplierKinds' : label === 'role' ? 'roles' : 'assetCategories'} doesn't list it`));
  undeclared('zone type', need.zoneTypes.filter((z) => z !== scenario.zoneType), r.zoneTypes);
  undeclared('supplier kind', need.supplierKinds, r.supplierKinds);
  undeclared('role', need.roles, r.roles);
  undeclared('asset category', need.assetCategories, r.assetCategories);
  return problems;
}
