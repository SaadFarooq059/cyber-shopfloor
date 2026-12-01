/**
 * Build-time content loader (Node only: used by server components during static export,
 * by the validate:content script and by unit tests). Never import from client components.
 */
import fs from 'node:fs';
import path from 'node:path';
import { CompanySchema, type Company } from '@/lib/schema/company';
import { ScenarioSchema, type Scenario } from '@/lib/schema/scenario';
import { LearningAidRefsFileSchema, type LearningAidRef } from '@/lib/schema/learningAid';
import { StatsFileSchema, type Stat } from '@/lib/schema/stats';
import { SiteSchema, type Site } from '@/lib/schema/site';
import { OwnContentSchema, type OwnContent } from '@/lib/schema/own';
import { DanzellContentSchema, type DanzellContent } from '@/lib/schema/danzell';
import { ResourcesSchema, type ResourcesFile } from '@/lib/schema/resources';
import { CeApplicabilitySchema, type CeApplicability } from '@/lib/schema/ce';
import { GAME_IDS, GameSchema, type Game } from '@/lib/schema/games';
import { resolveGame, unknownGameTokens } from '@/lib/games/engine';
import { parseToken } from '@/lib/engine/tokens';
import { CONTROL_KEYS } from '@/lib/schema/keys';
import { ActionSheetsSchema, EssentialsSchema, PlusContentSchema, type ActionSheets, type Essentials, type PlusContent } from '@/lib/schema/modules';
import { companyProblems, formatZodIssues, missingRequirements, scenarioCompanyProblems, scenarioProblems, scenarioRefIds, type Issue } from './validate';

export const CONTENT_DIR = path.join(process.cwd(), 'content');

export type ContentReport = {
  errors: Issue[];
  warnings: Issue[];
  companies: Company[];
  scenarios: Scenario[];
  learningAidRefs: LearningAidRef[];
  stats: Stat[];
  site: Site | null;
  essentials: Essentials | null;
  actionSheets: ActionSheets | null;
  plus: PlusContent | null;
  own: OwnContent | null;
  danzell: DanzellContent | null;
  resources: ResourcesFile | null;
  ce: CeApplicability | null;
  games: Game[];
};

/** Everything the pages need, already validated. */
export type Content = {
  companies: Company[];
  scenarios: Scenario[];
  learningAidRefs: LearningAidRef[];
  stats: Stat[];
  site: Site;
  essentials: Essentials;
  actionSheets: ActionSheets;
  plus: PlusContent;
  /** "Your own company" wording and readiness questions; provided only on the routes that use it (WithOwnContent). */
  own: OwnContent;
  /** Danzell readiness sections and matching rules (never IASME question text); per route like `own`. */
  danzell: DanzellContent;
  /** NCSC and official resources (SPEC §19.4): the /resources page and contextual links. */
  resources: ResourcesFile;
  /** Which Cyber Essentials controls apply to each asset; per route like `own` (the factory). */
  ce: CeApplicability;
  /** Awareness games (content/games), in G1–G6 order; per route like `own`. */
  games: Game[];
};

/** What the layout gives every page: route-specific content (scenarios, own, danzell) is added per route. */
export type ClientContent = Omit<Content, 'own' | 'danzell' | 'ce' | 'games'>;

function readJson(file: string, errors: Issue[]): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push({ file: rel(file), message: `cannot read JSON: ${(e as Error).message}` });
    return undefined;
  }
}

function rel(file: string): string {
  return path.relative(process.cwd(), file);
}

function jsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join(dir, f));
}

/** Loads and validates every content file. Never throws for content problems: they are returned as errors. */
export function loadContent(contentDir: string = CONTENT_DIR): ContentReport {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];

  function parse<T>(file: string, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: import('zod').ZodError } }): T | null {
    const raw = readJson(file, errors);
    if (raw === undefined) return null;
    const result = schema.safeParse(raw);
    if (!result.success) {
      errors.push(...formatZodIssues(rel(file), result.error));
      return null;
    }
    return result.data;
  }

  const companies: Company[] = [];
  const companyFiles = jsonFiles(path.join(contentDir, 'companies'));
  if (companyFiles.length === 0) errors.push({ file: rel(path.join(contentDir, 'companies')), message: 'no company models found' });
  for (const file of companyFiles) {
    const c = parse(file, CompanySchema);
    if (!c) continue;
    const expected = path.basename(file, '.json');
    if (c.id !== expected) errors.push({ file: rel(file), message: `company id "${c.id}" must match the file name "${expected}"` });
    for (const p of companyProblems(c)) errors.push({ file: rel(file), message: p });
    companies.push(c);
  }

  const scenarios: Scenario[] = [];
  const scenarioIds = new Set<string>();
  for (const file of jsonFiles(path.join(contentDir, 'scenarios'))) {
    const s = parse(file, ScenarioSchema);
    if (!s) continue;
    if (scenarioIds.has(s.id)) errors.push({ file: rel(file), message: `duplicate scenario id "${s.id}"` });
    scenarioIds.add(s.id);
    scenarios.push(s);
  }

  const refsFile = path.join(contentDir, 'learning-aid-refs.json');
  const learningAidRefs = parse(refsFile, LearningAidRefsFileSchema) ?? [];
  const stats = parse(path.join(contentDir, 'stats.json'), StatsFileSchema) ?? [];
  const site = parse(path.join(contentDir, 'site.json'), SiteSchema);
  const essentials = parse(path.join(contentDir, 'essentials.json'), EssentialsSchema);
  const actionSheets = parse(path.join(contentDir, 'action-sheets.json'), ActionSheetsSchema);
  const plus = parse(path.join(contentDir, 'plus.json'), PlusContentSchema);
  const own = parse(path.join(contentDir, 'own.json'), OwnContentSchema);
  const danzell = parse(path.join(contentDir, 'danzell.json'), DanzellContentSchema);
  const resources = parse(path.join(contentDir, 'resources.json'), ResourcesSchema);
  const ce = parse(path.join(contentDir, 'ce-applicability.json'), CeApplicabilitySchema);
  const games: Game[] = [];
  for (const file of jsonFiles(path.join(contentDir, 'games'))) {
    const g = parse(file, GameSchema);
    if (!g) continue;
    if (games.some((x) => x.id === g.id)) errors.push({ file: rel(file), message: `duplicate game id "${g.id}"` });
    for (const t of unknownGameTokens(g, parseToken)) errors.push({ file: rel(file), message: `unknown token "{{${t}}}"` });
    games.push(g);
  }
  games.sort((a, b) => a.id.localeCompare(b.id));
  for (const id of GAME_IDS) if (!games.some((g) => g.id === id)) errors.push({ file: 'content/games', message: `missing game ${id}` });

  // Cross-file checks.
  const knownRefs = new Set(learningAidRefs.map((r) => r.id));
  for (const s of scenarios) {
    for (const id of new Set(scenarioRefIds(s))) {
      if (!knownRefs.has(id)) errors.push({ file: `scenario ${s.id}`, message: `unknown learning aid ref "${id}"` });
    }
    for (const p of scenarioProblems(s)) errors.push({ file: `scenario ${s.id}`, message: p });
    for (const c of companies) {
      const missing = missingRequirements(s, c);
      if (missing.length) {
        warnings.push({ file: `scenario ${s.id}`, message: `hidden for company "${c.id}": missing ${missing.join(', ')}` });
        continue;
      }
      for (const p of scenarioCompanyProblems(s, c)) errors.push({ file: `scenario ${s.id}`, message: p });
    }
  }
  if (site?.defaultCompanyId && !companies.some((c) => c.id === site.defaultCompanyId)) {
    errors.push({ file: 'content/site.json', message: `defaultCompanyId "${site.defaultCompanyId}" is not a company model` });
  }
  if (site) {
    if (!site.playlists.some((p) => p.id === site.defaultPlaylist)) errors.push({ file: 'content/site.json', message: `defaultPlaylist "${site.defaultPlaylist}" is not a playlist` });
    for (const p of site.playlists)
      if (p.scenarioIds !== 'all')
        for (const id of p.scenarioIds) if (!scenarioIds.has(id)) errors.push({ file: 'content/site.json', message: `playlist "${p.id}": unknown scenario "${id}"` });
  }
  if (actionSheets) {
    for (const id of Object.keys(actionSheets.awareness.behaviourByRef)) {
      if (!knownRefs.has(id)) errors.push({ file: 'content/action-sheets.json', message: `unknown learning aid ref "${id}"` });
    }
  }
  if (essentials) {
    const ev = new Set(essentials.questionnaire.evidenceOptions.map((o) => o.id));
    essentials.questionnaire.sections.forEach((sec) =>
      sec.goodEvidence.forEach((id) => !ev.has(id) && errors.push({ file: 'content/essentials.json', message: `section "${sec.id}": unknown evidence option "${id}"` })),
    );
  }

  if (plus) {
    const refs = [...Object.values(plus.tests).map((t) => t.ref), ...plus.prepare.questions.map((q) => q.ref), 'CEP-06', 'CEP-07'];
    for (const id of new Set(refs)) if (!knownRefs.has(id)) errors.push({ file: 'content/plus.json', message: `unknown learning aid ref "${id}"` });
  }
  // Every place that shows contextual resources has at least one (1–2 are shown).
  if (resources) {
    const contexts = [
      ...scenarios.map((s) => `scenario:${s.id}`),
      ...CONTROL_KEYS.map((k) => `control:${k}`),
      ...['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'].map((t) => `plus:${t}`),
      ...['scope', 'findings', 'danzell', 'plus', 'awareness', 'plan'].map((r) => `report:${r}`),
    ];
    for (const c of contexts) {
      if (!resources.resources.some((r) => r.contexts.includes(c))) errors.push({ file: 'content/resources.json', message: `no resource for context "${c}"` });
    }
    const known = new Set(contexts);
    for (const r of resources.resources) for (const c of r.contexts) if (!known.has(c)) errors.push({ file: 'content/resources.json', message: `resource "${r.id}": unknown context "${c}"` });
  }
  for (const g of games) {
    const refs = g.kind === 'spot' ? g.scenes.flatMap((s) => s.spots.map((x) => x.ref)) : (g.items as { ref: string }[]).map((x) => x.ref);
    for (const r of new Set(refs)) if (r !== 'beyond' && !knownRefs.has(r)) errors.push({ file: `game ${g.id}`, message: `unknown learning aid ref "${r}"` });
    for (const c of companies) if (!resolveGame(g, c)) warnings.push({ file: `game ${g.id}`, message: `not playable for company "${c.id}"` });
  }
  if (ce) {
    const F = 'content/ce-applicability.json';
    const resIds = new Set(resources?.resources.map((r) => r.id) ?? []);
    for (const c of ce.controls) for (const id of c.resources) if (resources && !resIds.has(id)) errors.push({ file: F, message: `control "${c.id}": unknown resource "${id}"` });
    const sheetIds = new Set(danzell?.checks.map((k) => k.id) ?? []);
    for (const [cat, rule] of Object.entries(ce.categories))
      for (const [k, r] of Object.entries(rule.controls)) for (const id of r.sheet) if (danzell && !sheetIds.has(id)) errors.push({ file: F, message: `${cat} ${k}: unknown readiness sheet check "${id}"` });
  }
  for (const c of companies) {
    if (!c.plus) warnings.push({ file: `content/companies/${c.id}.json`, message: 'no "plus" block: Module C is not available for this company (run npm run import:companies)' });
  }

  return { errors, warnings, companies, scenarios, learningAidRefs, stats, site, essentials, actionSheets, plus, own, danzell, resources, ce, games };
}

/** For pages: load content and fail loudly if it is invalid (the build must not ship bad content). */
const cache = new Map<string, Content>();

export function loadValidContent(contentDir?: string): Content {
  const key = contentDir ?? CONTENT_DIR;
  const hit = cache.get(key);
  if (hit && process.env.NODE_ENV === 'production') return hit;
  const r = loadContent(contentDir);
  if (r.errors.length || !r.site || !r.essentials || !r.actionSheets || !r.plus || !r.own || !r.danzell || !r.resources || !r.ce) {
    throw new Error(`Invalid content:\n${r.errors.map((e) => `${e.file}: ${e.message}`).join('\n')}`);
  }
  // Scenarios in a stable order (A1, A2, …) regardless of file names.
  const scenarios = [...r.scenarios].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  const content = { companies: r.companies, scenarios, learningAidRefs: r.learningAidRefs, stats: r.stats, site: r.site, essentials: r.essentials, actionSheets: r.actionSheets, plus: r.plus, own: r.own, danzell: r.danzell, resources: r.resources, ce: r.ce, games: r.games };
  cache.set(key, content);
  return content;
}
