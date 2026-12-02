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

  it('puts the internet straight above the router and the car park outside the building', () => {
    const c = company();
    const l = buildLayout(c);
    const router = l.assets.find((a) => a.category === 'Network' && c.zones.find((z) => z.id === a.zoneId)?.type === 'office')!;
    expect(internetPoint(l, c)).toEqual([router.position[0], 7.5, router.position[2]]);
    expect(internetPoint(l)[0]).toBeLessThan(l.building.x);
    expect(carParkPoint(l)[0]).toBeGreaterThan(l.building.x + l.building.w);
  });

  it('travels between two points along an overhead tray at right angles, ending on them', () => {
    expect(archPoint([0, 0, 0], [4, 0, 0], 0)).toEqual([0, 0, 0]);
    expect(archPoint([0, 0, 0], [4, 0, 0], 1)).toEqual([4, 0, 0]);
    expect(archPoint([0, 0, 0], [4, 0, 0], 0.5)).toEqual([2, 2, 0]);
    // Stacked points (router → internet) are one vertical run.
    expect(archPoint([1, 2, 1], [1, 7.5, 1], 0.5)).toEqual([1, 4.75, 1]);
  });

  it('shows one supplier remote session at a time, with quiet gaps', () => {
    const ids = ['a', 'b'];
    expect(activeSupplier(ids, 1)).toBe('a');
    expect(activeSupplier(ids, 7)).toBeNull();
    expect(activeSupplier(ids, 10)).toBe('b');
    expect(activeSupplier([], 1)).toBeNull();
  });
});
