import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildLayout } from '@/lib/factory/layout';
import { computeRoutes, deviceBadges, inset, pointAlong, roundedPath, routeLength, segmentHitsRect, vanBox, zoneTitle, type Route } from '@/lib/factory/routing';
import type { Company } from '@/lib/schema/company';

const { companies } = loadValidContent();

function problems(company: Company): string[] {
  const layout = buildLayout(company);
  const { routes } = computeRoutes(company, layout);
  const badges = deviceBadges(company, layout);
  const out: string[] = [];
  const zoneOf = new Map(layout.assets.map((a) => [a.assetId, a.zoneId]));
  for (const r of routes) {
    const endZones = new Set([zoneOf.get(r.from), zoneOf.get(r.to)].filter(Boolean));
    const ends = new Set([r.from, r.to]);
    for (let i = 0; i < r.points.length - 1; i++) {
      const p = r.points[i]!;
      const q = r.points[i + 1]!;
      if (Math.abs(p[0] - q[0]) > 1e-6 && Math.abs(p[1] - q[1]) > 1e-6) out.push(`${r.id}: segment ${i} is not at a right angle`);
      layout.zones.forEach((z, zi) => {
        if (segmentHitsRect(p, q, zoneTitle(z, zi).box)) out.push(`${r.id}: crosses the title of ${z.name}`);
        if (!endZones.has(z.zoneId) && segmentHitsRect(p, q, inset(z.rect, 0.05))) out.push(`${r.id}: crosses the floor of ${z.name}`);
      });
      for (const a of layout.assets) if (!ends.has(a.assetId) && segmentHitsRect(p, q, badges.get(a.assetId)!.box)) out.push(`${r.id}: crosses device ${a.assetId}`);
      for (const s of layout.suppliers) if (!ends.has(s.supplierId) && segmentHitsRect(p, q, vanBox(s.position))) out.push(`${r.id}: crosses van ${s.supplierId}`);
    }
  }
  return out;
}

describe('cable routing (2D and 3D share these routes)', () => {
  it.each(companies.map((c) => [c.name, c] as const))('%s: no route crosses an area title, a device, a van or another area', (_name, company) => {
    expect(problems(company)).toEqual([]);
  });

  it.each(companies.map((c) => [c.name, c] as const))('%s: every connection gets a route', (_name, company) => {
    const layout = buildLayout(company);
    const { routes, routerId } = computeRoutes(company, layout);
    const kinds = (k: Route['kind']) => routes.filter((r) => r.kind === k).length;
    expect(routerId).toBeTruthy();
    const field = new Set(layout.zones.filter((z) => z.kind === 'field').map((z) => z.zoneId));
    const expectedNetwork = layout.assets.filter((a) => a.assetId !== routerId && a.category !== 'Cloud' && !field.has(a.zoneId)).length;
    expect(kinds('network')).toBe(expectedNetwork);
    expect(kinds('cloud')).toBe(layout.assets.filter((a) => a.category === 'Cloud').length);
    expect(kinds('internet')).toBe(1);
    expect(kinds('supplier')).toBe(layout.suppliers.reduce((n, s) => n + s.links.length, 0));
  });

  it('supplier routes pass through the site entrance', () => {
    const c = companies[0]!;
    const layout = buildLayout(c);
    const { routes, entrance } = computeRoutes(c, layout);
    for (const r of routes.filter((x) => x.kind === 'supplier')) {
      const near = r.points.some((p, i) => {
        const q = r.points[i + 1];
        if (!q) return false;
        const box = { x: entrance[0] - 0.6, z: entrance[1] - 0.6, w: 1.2, d: 1.2 };
        return segmentHitsRect(p, q, box) || (Math.abs(p[0] - entrance[0]) < 0.6 && Math.abs(p[1] - entrance[1]) < 0.6);
      });
      expect(near, r.id).toBe(true);
    }
  });

  it('is deterministic', () => {
    const c = companies[0]!;
    const layout = buildLayout(c);
    expect(computeRoutes(c, layout)).toEqual(computeRoutes(c, layout));
  });

  it('helpers: rounded path, length and points along a route', () => {
    const pts: [number, number][] = [
      [0, 0],
      [4, 0],
      [4, 3],
    ];
    expect(routeLength(pts)).toBe(7);
    expect(pointAlong(pts, 0.5)).toEqual([3.5, 0]);
    expect(pointAlong(pts, 1)).toEqual([4, 3]);
    expect(roundedPath(pts)).toMatch(/^M0\.00,0\.00 L3\.55,0\.00 Q4\.00,0\.00 4\.00,0\.45 L4\.00,3\.00$/);
  });
});
