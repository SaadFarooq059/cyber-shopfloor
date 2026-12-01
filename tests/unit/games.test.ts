/**
 * Awareness games (content/games, lib/games): every game loads and resolves for both companies and a sparse company
 * (dummy data), only fictional .example domains appear, scoring and the recap work for each kind, the Patch rush
 * 14-day rule, Spot the hazards placement, the passphrase checker, and the misses that feed the action sheet.
 */
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { CompanySchema, type Company } from '@/lib/schema/company';
import { GAME_IDS, GameSchema, type Game, type PatchGame } from '@/lib/schema/games';
import { checkPassphrase, domains, gameMissCounts, isCorrect, patchOk, resolveGame, resultItems, scoreGame } from '@/lib/games/engine';
import { placeSpots } from '@/lib/games/spot';
import { buildLayout } from '@/lib/factory/layout';
import { prefillAwarenessSheet } from '@/lib/engine/progress';
import { sampleCompany } from './fixtures';

const content = loadValidContent();

/** A company with no suppliers and only an office and a production floor (dummy data). */
function sparseCompany(): Company {
  const base = sampleCompany();
  const keep = new Set(['office', 'production']);
  const zones = base.zones.filter((z: { type: string }) => keep.has(z.type));
  const zoneIds = new Set(zones.map((z: { id: string }) => z.id));
  const assets = base.assets.filter((a: { zoneId: string }) => zoneIds.has(a.zoneId)).map((a: Record<string, unknown>) => ({ ...a, supplierIds: undefined }));
  const people = base.people.filter((p: { zoneId: string }) => zoneIds.has(p.zoneId));
  return CompanySchema.parse({ ...base, id: 'sparse', name: 'Sparse Example Fabrications Ltd', zones, assets, people, suppliers: [], dataAssets: [], plus: undefined });
}

const companies = [...content.companies, sparseCompany()];
const strings = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
};

describe('awareness games content', () => {
  it('all six games load, in order, 1–3 minutes each', () => {
    expect(content.games.map((g) => g.id)).toEqual([...GAME_IDS]);
    for (const g of content.games) {
      expect(g.minutes).toBeGreaterThanOrEqual(1);
      expect(g.minutes).toBeLessThanOrEqual(3);
    }
    const spot = content.games.find((g) => g.kind === 'spot')!;
    expect(spot.kind === 'spot' && spot.scenes.map((s) => s.zoneType).sort()).toEqual(['office', 'production', 'stores']);
  });

  for (const company of companies)
    it(`${company.id}: every game resolves, with no tokens left and only fictional .example addresses`, () => {
      for (const g of content.games) {
        const r = resolveGame(g, company);
        expect(r, `${g.id} for ${company.id}`).not.toBeNull();
        for (const s of strings(r)) {
          expect(s, `${g.id}`).not.toMatch(/\{\{|\[missing/);
          for (const m of s.matchAll(/[\w.-]+@([\w-]+(?:\.[\w-]+)+)|https?:\/\/([\w-]+(?:\.[\w-]+)+)/g)) expect(m[1] ?? m[2], `${g.id}: ${s}`).toMatch(/\.example$/);
        }
        // The resolved game still satisfies the schema (answers are options, enough items, 8–10 hazards per scene).
        expect(GameSchema.safeParse(r).success, g.id).toBe(true);
      }
    });

  it('lookalike domains are different from the real one and stay on .example', () => {
    const y = content.companies.find((c) => c.id === 'yorvale')!;
    const d = domains(y);
    expect(d.domain).toBe('yorvale-modular.example');
    expect(d['domain.swap']).toBe('yorvaie-modular.example');
    for (const k of ['domain.swap', 'domain.hyphen', 'domain.extra']) {
      expect(d[k]).not.toBe(d.domain);
      expect(d[k]).toMatch(/\.example$/);
    }
  });

  it('a sparse company drops items it cannot support (no suppliers) but keeps enough to play', () => {
    const s = sparseCompany();
    const inbox = resolveGame(content.games.find((g) => g.id === 'G2')!, s)!;
    expect('items' in inbox && inbox.items.length).toBeLessThan(10);
    expect('items' in inbox && inbox.items.length).toBeGreaterThanOrEqual(5);
    const spot = resolveGame(content.games.find((g) => g.id === 'G1')!, s)!;
    expect(spot.kind === 'spot' && spot.scenes.map((x) => x.zoneType).sort()).toEqual(['office', 'production']);
  });
});

describe('scoring and recap', () => {
  const y = content.companies.find((c) => c.id === 'yorvale')!;
  const game = (id: string) => resolveGame(content.games.find((g) => g.id === id)!, y)! as Game;

  for (const id of ['G2', 'G3', 'G5', 'G6'])
    it(`${id}: all right answers score full marks; wrong answers appear in "what you missed" with the right answer`, () => {
      const g = game(id) as Extract<Game, { kind: 'inbox' | 'links' | 'remote' | 'words' }>;
      const right = Object.fromEntries(g.items.map((i) => [i.id, i.answer]));
      expect(scoreGame(g, right)).toMatchObject({ score: g.items.length, total: g.items.length, accuracy: 1, missed: [] });
      const first = g.items[0]!;
      const wrongId = g.options.find((o) => o.id !== first.answer && !first.accept?.includes(o.id))!.id;
      const s = scoreGame(g, { ...right, [first.id]: wrongId });
      expect(s.score).toBe(g.items.length - 1);
      expect(s.missed).toHaveLength(1);
      expect(s.missed[0]).toMatchObject({ id: first.id, right: g.options.find((o) => o.id === first.answer)!.label });
      // Unanswered items count as missed.
      expect(scoreGame(g, {}).missed).toHaveLength(g.items.length);
    });

  it('Inbox sort: messages that are both suspicious and reportable accept either answer', () => {
    const g = game('G2') as Extract<Game, { kind: 'inbox' }>;
    const parcel = g.items.find((i) => i.id === 'parcel')!;
    expect(isCorrect(g, parcel.id, 'suspicious')).toBe(true);
    expect(isCorrect(g, parcel.id, 'report')).toBe(true);
    expect(isCorrect(g, parcel.id, 'safe')).toBe(false);
  });

  it('Patch rush: high and critical within 14 days, no stopping production, and a schedule exists that fits the windows', () => {
    const g = game('G4') as PatchGame;
    const u = (id: string) => g.items.find((x) => x.id === id)!;
    expect(patchOk(g, u('os-critical-12'), 'tonight')).toBe(true);
    expect(patchOk(g, u('os-critical-12'), 'saturday')).toBe(false); // 12 + 4 > 14
    expect(patchOk(g, u('os-critical-12'), 'now')).toBe(false); // tonight is in time, so don't stop the line
    expect(patchOk(g, u('router-high-3'), 'shutdown')).toBe(false); // 3 + 21 > 14
    expect(patchOk(g, u('pdf-medium-5'), 'shutdown')).toBe(true);
    expect(patchOk(g, u('pdf-medium-5'), 'now')).toBe(false);
    // A perfect schedule within the windows' room.
    const plan: Record<string, string> = { 'os-critical-12': 'tonight', 'laptop-critical-13': 'tonight', 'router-high-3': 'saturday', 'browser-critical-1': 'saturday', 'office-high-10': 'saturday', 'pdf-medium-5': 'shutdown', 'design-low-2': 'shutdown', 'printer-medium-2': 'shutdown' };
    for (const w of g.windows) expect(Object.values(plan).filter((x) => x === w.id).length).toBeLessThanOrEqual(w.capacity);
    expect(scoreGame(g, plan).score).toBe(g.items.length);
  });

  it('Spot the hazards: hazards found score, false alarms are listed, missed hazards are recapped', () => {
    const g = game('G1') as Extract<Game, { kind: 'spot' }>;
    const scene = g.scenes.find((s) => s.zoneType === 'office')!;
    const hazards = scene.spots.filter((s) => s.hazard);
    const decoy = scene.spots.find((s) => !s.hazard)!;
    const answers = Object.fromEntries([...hazards.slice(0, 5).map((h) => [h.id, 'problem']), [decoy.id, 'problem']]);
    const s = scoreGame(g, answers, 'office');
    expect(s.score).toBe(5);
    expect(s.total).toBe(hazards.length);
    expect(s.falseAlarms.map((x) => x.id)).toEqual([decoy.id]);
    expect(s.missed).toHaveLength(hazards.length - 5);
    expect(s.accuracy).toBeCloseTo(5 / 6);
  });

  it('every spot is placed inside its area (vans aside), for both companies', () => {
    for (const c of content.companies) {
      const layout = buildLayout(c, 'scene');
      const g = resolveGame(content.games.find((x) => x.id === 'G1')!, c)! as Extract<Game, { kind: 'spot' }>;
      for (const sc of g.scenes) {
        const placed = placeSpots(sc, c, layout);
        expect(placed.spots).toHaveLength(sc.spots.length);
        const r = placed.rect!;
        for (const p of placed.spots) {
          if (p.spot.anchor.kind === 'van') continue;
          expect(p.position[0]).toBeGreaterThanOrEqual(r.x);
          expect(p.position[0]).toBeLessThanOrEqual(r.x + r.w);
          expect(p.position[2]).toBeGreaterThanOrEqual(r.z);
          expect(p.position[2]).toBeLessThanOrEqual(r.z + r.d);
        }
      }
    }
  });

  it('missed learning aid sections feed the action sheet suggestion; "beyond" items are left out', () => {
    const g = game('G5') as Extract<Game, { kind: 'remote' }>;
    const wrong = Object.fromEntries(g.items.map((i) => [i.id, g.options.find((o) => o.id !== i.answer)!.id]));
    const results = { G5: { answers: wrong, score: 0, total: g.items.length, completedAt: '2026-12-01T10:00:00Z' } };
    const misses = gameMissCounts([g], results);
    expect(misses.get('AW-04c')).toBeGreaterThan(0);
    const sheet = prefillAwarenessSheet([], content.actionSheets.awareness, misses);
    expect(sheet.behaviour).toBe(content.actionSheets.awareness.behaviourByRef['AW-04c']);
    const words = game('G6');
    const wr = { G6: { answers: {}, score: 0, total: 8, completedAt: '2026-12-01T10:00:00Z' } };
    expect(gameMissCounts([words], wr).size).toBe(0);
    expect(resultItems(words, wr.G6).every((i) => !i.correct && i.ref === 'beyond')).toBe(true);
  });
});

describe('three random words', () => {
  const obvious = ['password', 'yorvale-modular', 'red', 'green', 'blue'];
  it('accepts three unrelated words of enough length', () => {
    expect(checkPassphrase(['kettle', 'lantern', 'orbit'], obvious, 12)).toMatchObject({ ok: true, tips: [] });
  });
  it('flags too few words, obvious words, repeats and short totals', () => {
    expect(checkPassphrase(['kettle', 'lantern'], obvious, 12).tips[0]).toMatch(/1 more word/);
    expect(checkPassphrase(['password', 'lantern', 'orbit'], obvious, 12).tips.join(' ')).toMatch(/obvious words: password/);
    expect(checkPassphrase(['orbit', 'orbit', 'lantern'], obvious, 12).tips.join(' ')).toMatch(/three different/);
    expect(checkPassphrase(['cat', 'dog', 'cow'], obvious, 12).tips.join(' ')).toMatch(/at least 12/);
    expect(checkPassphrase(['red', 'green', 'blue'], obvious, 12).ok).toBe(false);
  });
});
