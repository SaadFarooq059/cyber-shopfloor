import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { buildLayout } from '@/lib/factory/layout';
import { archPoint, carParkPoint, internetPoint, networkEdges, routerAsset } from '@/lib/factory/network';
import { activeSupplier } from '@/components/factory/life';
import { loadValidContent } from '@/lib/content/load';
import { sampleCompany } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());

describe('factory network (Factory life data flows)', () => {
  it('picks the office router as the hub', () => {
    const c = company();
    const r = routerAsset(c, buildLayout(c));
    expect(r?.category).toBe('Network');
    expect(c.zones.find((z) => z.id === r?.zoneId)?.type).toBe('office');
  });

  it('links every on-site device to the router, the router to every cloud service and to the internet', () => {
    const c = company();
    const layout = buildLayout(c);
    const edges = networkEdges(c, layout);
    const router = routerAsset(c, layout)!;
    const field = new Set(layout.zones.filter((z) => z.kind === 'field').map((z) => z.zoneId));
    for (const a of layout.assets) {
      if (a.assetId === router.assetId) continue;
      if (a.category === 'Cloud') expect(edges.some((e) => e.fromId === router.assetId && e.toId === a.assetId)).toBe(true);
      else if (!field.has(a.zoneId)) expect(edges.some((e) => e.fromId === a.assetId && e.toId === router.assetId)).toBe(true);
    }
    expect(edges.some((e) => e.fromId === router.assetId && e.toId === undefined && e.to === internetPoint(layout))).toBe(false);
    expect(edges.filter((e) => e.toId === undefined)).toHaveLength(1);
  });

  it('works for every company model, including one with no network device', () => {
    for (const c of loadValidContent().companies) {
      const layout = buildLayout(c);
      expect(networkEdges(c, layout).length).toBeGreaterThan(0);
    }
    // Only the layout matters here, so skip the schema (suppliers would still reference the removed router).
    const c = company();
    const noNet: Company = { ...c, assets: c.assets.filter((a) => a.category !== 'Network'), suppliers: [] };
    const edges = networkEdges(noNet, buildLayout(noNet));
    expect(edges.length).toBeGreaterThan(0);
    expect(routerAsset(noNet, buildLayout(noNet))).toBeUndefined();
  });

  it('places the internet beyond the site edge and the car park outside the building', () => {
    const c = company();
    const l = buildLayout(c);
    expect(internetPoint(l)[0]).toBeLessThan(l.building.x);
    expect(carParkPoint(l)[2]).toBeGreaterThan(l.building.z + l.building.d);
  });

  it('arches between two points and ends on them', () => {
    expect(archPoint([0, 0, 0], [4, 0, 0], 0)).toEqual([0, 0, 0]);
    expect(archPoint([0, 0, 0], [4, 0, 0], 1)).toEqual([4, 0, 0]);
    expect(archPoint([0, 0, 0], [4, 0, 0], 0.5)[1]).toBeGreaterThan(0.9);
  });

  it('shows one supplier remote session at a time, with quiet gaps', () => {
    const ids = ['a', 'b'];
    expect(activeSupplier(ids, 1)).toBe('a');
    expect(activeSupplier(ids, 7)).toBeNull();
    expect(activeSupplier(ids, 10)).toBe('b');
    expect(activeSupplier([], 1)).toBeNull();
  });
});
