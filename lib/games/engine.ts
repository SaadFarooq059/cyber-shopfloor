/**
 * Awareness games (content/games/*.json): resolving a game for a company (tokens, lookalike domains, items the company
 * can't support dropped), scoring, the "what you missed" recap and the learning aid sections missed (for the debrief
 * and the action sheet). Pure, no Zod.
 */
import type { Company } from '@/lib/schema/company';
import type { Game, PatchGame, Spot, SpotScene } from '@/lib/schema/games';
import { findTokens, resolveText, resolveToken, slugify } from '@/lib/engine/tokens';

export type GameResult = {
  /** Item id → the answer given (option id, or window id for Patch rush). */
  answers: Record<string, string>;
  /** Spot the hazards: the zone type played. */
  scene?: string;
  score: number;
  total: number;
  completedAt: string;
};

// ---------- Fictional domains ----------

/** "Yorvale Modular Ltd" → "yorvale-modular" (no legal suffix). */
export function domainBase(company: Pick<Company, 'name'>): string {
  return slugify(company.name).replace(/-(ltd|limited|plc|llp|co|uk|group)$/g, '').replace(/-(ltd|limited|plc|llp|co|uk|group)$/g, '') || 'company';
}

/** Lookalike tricks, always on .example (never a real domain). */
export function domains(company: Pick<Company, 'name'>) {
  const b = domainBase(company);
  const swap = b.includes('l') ? b.replace('l', 'i') : b.includes('o') ? b.replace('o', '0') : b.includes('m') ? b.replace('m', 'rn') : `${b[0]}${b}`;
  const hyphen = b.includes('-') ? b.replace('-', '') : `${b.slice(0, Math.ceil(b.length / 2))}-${b.slice(Math.ceil(b.length / 2))}`;
  return { domain: `${b}.example`, 'domain.swap': `${swap}.example`, 'domain.hyphen': `${hyphen}.example`, 'domain.extra': `${b}-payments.example` } as Record<string, string>;
}

const GAME_TOKENS = ['domain', 'domain.swap', 'domain.hyphen', 'domain.extra'];
const isGameToken = (raw: string) => GAME_TOKENS.includes(raw.trim());

/** Tokens a game may use: the scenario tokens plus the fictional domains. */
export function unknownGameTokens(value: unknown, parse: (raw: string) => unknown): string[] {
  const out = new Set<string>();
  walk(value, (s) => {
    for (const t of findTokens(s)) if (!isGameToken(t) && !parse(t)) out.add(t);
    return s;
  });
  return [...out];
}

function walk(value: unknown, fn: (s: string) => string): unknown {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => walk(v, fn));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, fn)]));
  return value;
}

/** True when every token in the value resolves for this company. */
function resolvable(value: unknown, company: Company): boolean {
  let ok = true;
  walk(value, (s) => {
    for (const t of findTokens(s)) if (!isGameToken(t) && resolveToken(t, company) === undefined) ok = false;
    return s;
  });
  return ok;
}

function fill<T>(value: T, company: Company): T {
  const d = domains(company);
  return walk(value, (s) => resolveText(s.replace(/\{\{\s*(domain(?:\.\w+)?)\s*\}\}/g, (m, k: string) => d[k] ?? m), company)) as T;
}

/**
 * The game for this company: tokens filled in, items it can't support (e.g. no supplier of that kind) dropped, and
 * for Spot the hazards only the scenes for areas it has. Null when too little is left to play.
 */
export function resolveGame(game: Game, company: Company): Game | null {
  if (game.kind === 'spot') {
    const scenes = game.scenes.filter((s) => company.zones.some((z) => z.type === s.zoneType)).map((s) => ({ ...s, spots: s.spots.filter((x) => resolvable(x, company)) }));
    return scenes.length ? fill({ ...game, scenes }, company) : null;
  }
  const items = (game.items as { id: string }[]).filter((it) => resolvable(it, company));
  if (items.length < 5) return null;
  return fill({ ...game, items } as Game, company);
}

// ---------- Scoring ----------

export type RecapItem = { id: string; ref: string; label: string; explanation: string; your?: string; right: string };
export type GameScore = { score: number; total: number; answered: number; correct: number; accuracy: number | null; missed: RecapItem[]; falseAlarms: RecapItem[]; correctIds: string[] };

/** Patch rush: the last day an update can go in (high and critical: within 14 days of release). */
export const deadlineDay = (u: PatchGame['items'][number]) => (u.severity === 'high' || u.severity === 'critical' ? 14 - u.daysSince : Infinity);

/** Is this window right for this update? In time, and not stopping production unless nothing else is in time. */
export function patchOk(game: PatchGame, u: PatchGame['items'][number], windowId: string | undefined): boolean {
  const w = game.windows.find((x) => x.id === windowId);
  if (!w) return false;
  const last = deadlineDay(u);
  if (w.day > last) return false;
  if (!w.stopsProduction) return true;
  return !game.windows.some((x) => !x.stopsProduction && x.day <= last);
}

/** The windows that would be right for an update (for the recap). */
export const rightWindows = (game: PatchGame, u: PatchGame['items'][number]) => game.windows.filter((w) => patchOk(game, u, w.id));

export function spotScene(game: Extract<Game, { kind: 'spot' }>, zoneType?: string): SpotScene {
  return game.scenes.find((s) => s.zoneType === zoneType) ?? game.scenes[0]!;
}

/** A short label for an item (recap, debrief). */
export function itemLabel(game: Game, id: string): string {
  switch (game.kind) {
    case 'spot':
      for (const s of game.scenes) {
        const x = s.spots.find((p) => p.id === id);
        if (x) return `${x.label}: ${x.seen}`;
      }
      return id;
    case 'inbox': {
      const it = game.items.find((x) => x.id === id);
      return it ? `${it.subject ?? it.body.slice(0, 60)} (${it.from})` : id;
    }
    case 'links':
      return game.items.find((x) => x.id === id)?.shown ?? id;
    case 'remote':
      return game.items.find((x) => x.id === id)?.request ?? id;
    case 'words':
      return game.items.find((x) => x.id === id)?.candidate ?? id;
    case 'patch': {
      const it = game.items.find((x) => x.id === id);
      return it ? `${it.title} (${it.device}, ${it.severity}, ${it.daysSince} days)` : id;
    }
  }
}

export function isCorrect(game: Game, id: string, answer: string | undefined): boolean {
  if (answer === undefined) return false;
  if (game.kind === 'spot') {
    const spot = game.scenes.flatMap((s) => s.spots).find((x) => x.id === id);
    return !!spot && answer === (spot.hazard ? 'problem' : 'fine');
  }
  if (game.kind === 'patch') {
    const u = game.items.find((x) => x.id === id);
    return !!u && patchOk(game, u, answer);
  }
  const it = (game.items as { id: string; answer: string; accept?: string[] }[]).find((x) => x.id === id);
  return !!it && (it.answer === answer || !!it.accept?.includes(answer));
}

const optionLabel = (game: Game, id: string | undefined) => (id === undefined ? undefined : 'options' in game ? (game.options.find((o) => o.id === id)?.label ?? id) : game.kind === 'patch' ? (game.windows.find((w) => w.id === id)?.label ?? id) : id);

export function scoreGame(game: Game, answers: Record<string, string>, scene?: string): GameScore {
  if (game.kind === 'spot') {
    const spots: Spot[] = spotScene(game, scene).spots;
    const recap = (x: Spot): RecapItem => ({ id: x.id, ref: x.ref, label: `${x.label}: ${x.seen}`, explanation: x.explanation, your: optionLabel(game, answers[x.id]), right: optionLabel(game, x.hazard ? 'problem' : 'fine')! });
    const hazards = spots.filter((x) => x.hazard);
    const judged = spots.filter((x) => answers[x.id] !== undefined);
    const right = judged.filter((x) => isCorrect(game, x.id, answers[x.id]));
    return {
      score: hazards.filter((x) => answers[x.id] === 'problem').length,
      total: hazards.length,
      answered: judged.length,
      correct: right.length,
      accuracy: judged.length ? right.length / judged.length : null,
      missed: hazards.filter((x) => answers[x.id] !== 'problem').map(recap),
      falseAlarms: spots.filter((x) => !x.hazard && answers[x.id] === 'problem').map(recap),
      correctIds: right.map((x) => x.id),
    };
  }
  const items = game.items as { id: string; ref: string; explanation: string; answer?: string }[];
  const answered = items.filter((x) => answers[x.id] !== undefined);
  const right = items.filter((x) => isCorrect(game, x.id, answers[x.id]));
  const rightLabel = (x: (typeof items)[number]) =>
    game.kind === 'patch' ? rightWindows(game, game.items.find((u) => u.id === x.id)!).map((w) => w.label).join(' or ') : optionLabel(game, x.answer)!;
  return {
    score: right.length,
    total: items.length,
    answered: answered.length,
    correct: right.length,
    accuracy: answered.length ? right.length / answered.length : null,
    missed: items.filter((x) => !right.includes(x)).map((x) => ({ id: x.id, ref: x.ref, label: itemLabel(game, x.id), explanation: x.explanation, your: optionLabel(game, answers[x.id]), right: rightLabel(x) })),
    falseAlarms: [],
    correctIds: right.map((x) => x.id),
  };
}

/** Items played in a saved result, right or wrong, with their learning aid section (for the debrief). */
export function resultItems(game: Game, r: GameResult): { id: string; ref: string; label: string; correct: boolean; explanation: string }[] {
  const s = scoreGame(game, r.answers, r.scene);
  const wrong = new Map([...s.missed, ...s.falseAlarms].map((m) => [m.id, m]));
  const all =
    game.kind === 'spot'
      ? spotScene(game, r.scene).spots.filter((x) => x.hazard || r.answers[x.id] !== undefined)
      : (game.items as { id: string; ref: string; explanation: string }[]);
  return all.map((x) => ({ id: x.id, ref: x.ref, label: itemLabel(game, x.id), correct: !wrong.has(x.id), explanation: x.explanation }));
}

/** Misses per learning aid section across saved games ("beyond" left out), for the action sheet. */
export function gameMissCounts(games: Game[], results: Record<string, GameResult> | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const g of games) {
    const r = results?.[g.id];
    if (!r) continue;
    for (const it of resultItems(g, r)) if (!it.correct && it.ref !== 'beyond') out.set(it.ref, (out.get(it.ref) ?? 0) + 1);
  }
  return out;
}

// ---------- Three random words ----------

export type PassphraseCheck = { ok: boolean; length: number; tips: string[] };

/** Feedback on a passphrase being built (never stored). No cracking estimates, just the NCSC advice. */
export function checkPassphrase(words: string[], obvious: string[], minLength: number): PassphraseCheck {
  const clean = words.map((w) => w.trim()).filter(Boolean);
  const tips: string[] = [];
  const length = clean.join('').length;
  if (clean.length < 3) tips.push(`Add ${3 - clean.length} more word${clean.length === 2 ? '' : 's'}.`);
  const low = clean.map((w) => w.toLowerCase());
  const obv = obvious.map((o) => o.toLowerCase());
  const hit = low.filter((w) => obv.some((o) => o && (w === o || (o.length > 3 && w.includes(o)))));
  if (hit.length) tips.push(`Avoid obvious words: ${[...new Set(hit)].join(', ')}.`);
  if (new Set(low).size < low.length) tips.push('Use three different words.');
  if (low.some((w) => w.length < 3)) tips.push('Use real words of three letters or more.');
  if (clean.length >= 3 && length < minLength) tips.push(`Make it longer: at least ${minLength} letters in total.`);
  return { ok: clean.length >= 3 && !tips.length, length, tips };
}
