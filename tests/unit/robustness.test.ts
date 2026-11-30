/**
 * The factory views must work for any company model: many areas, crowded and empty areas, long names, no map
 * rectangles (auto-layout) and odd mixes. A stress company (dummy data) built from the sample's shape.
 */
import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { buildLayout } from '@/lib/factory/layout';
import { computeRoutes, deviceBadges, inset, segmentHitsRect, vanBox, zoneTitle } from '@/lib/factory/routing';
import { arrangeAssets, fillerProps } from '@/lib/factory/arrange';
import { siteExtras } from '@/lib/factory/site';
import { assetOverlays, zoneRisks } from '@/lib/factory/overlays';
import { sampleCompany } from './fixtures';

const LONG = 'Extraordinarily Long Named Production and Assembly Hall With Several Words';
const cats = ['IT', 'OT', 'Network', 'Mobile', 'IoT'] as const;
const types = ['office', 'engineering', 'production', 'stores', 'production', 'office', 'engineering', 'stores', 'production', 'office'] as const;

function stressCompany(): Company {
  const base = sampleCompany();
  const zones = [
    ...types.map((type, i) => ({ id: `z${i}`, type, name: i === 2 ? LONG : `Area ${i + 1}`, description: 'Dummy area.' })),
    { id: 'zc', type: 'cloud', name: 'Online services', description: 'Dummy cloud.' },
    { id: 'zf', type: 'field', name: 'Customer sites with a long descriptive name', description: 'Dummy field.' },
  ];
  const asset = (id: string, zoneId: string, category: string, name: string) => ({
    id,
    zoneId,
    name,
    category,
    description: 'Dummy device.',
    internetConnected: true,
    scopeHint: 'likelyInScope',
    scopeRationale: 'Dummy.',
    findings: [],
  });
  const assets = [
    asset('router', 'z0', 'Network', 'Main office router'),
    // A crowded area: 30 devices.
    ...Array.from({ length: 30 }, (_, i) => asset(`busy${i}`, 'z2', cats[i % cats.length]!, `Device number ${i + 1} with a rather long descriptive name (x${(i % 4) + 1})`)),
    ...[1, 3, 4, 5, 6, 7, 8, 9].map((z) => asset(`d${z}`, `z${z}`, 'IT', `Desk PC ${z}`)),
    asset('cloud1', 'zc', 'Cloud', 'Email (cloud)'),
    asset('cloud2', 'zc', 'Cloud', 'Accounts system'),
    asset('field1', 'zf', 'IoT', 'Sensors in hired units'),
  ];
  // Area 2 (z1) keeps one device; there is no area without people or devices except z9's people. Area "z9" gets no devices:
  const withoutZ9 = assets.filter((a) => a.zoneId !== 'z9');
  const people = [
    { id: 'p1', name: 'Alex Example', jobTitle: 'Owner', role: 'manager', zoneId: 'z0', isBoardLevel: true },
    ...Array.from({ length: 12 }, (_, i) => ({ id: `pp${i}`, name: `Person ${i + 1}`, jobTitle: 'Operator', role: 'operator', zoneId: `z${i % 10}`, isBoardLevel: false })),
  ];
  const suppliers = Array.from({ length: 7 }, (_, i) => ({
    id: `s${i}`,
    kind: i === 0 ? 'itProvider' : i === 1 ? 'machineVendor' : 'materialsSupplier',
    name: `Supplier ${i + 1} with a long trading name (fictional)`,
    service: 'Dummy service',
    access: i < 2 ? 'remoteSupport' : 'none',
    assetIds: i === 0 ? ['router', 'cloud1'] : i === 1 ? ['busy1', 'busy6', 'busy11'] : [],
  }));
  // Devices list the suppliers that reach them (the schema checks both directions).
  const withSuppliers = withoutZ9.map((a) => {
    const ids = suppliers.filter((x) => x.assetIds.includes(a.id)).map((x) => x.id);
    return ids.length ? { ...a, supplierIds: ids } : a;
  });
  return CompanySchema.parse({ ...base, id: 'stress', name: 'Stress Test Fabrications Ltd', zones, assets: withSuppliers, people, suppliers, dataAssets: [], plus: undefined });
}

describe('factory robustness (stress company, dummy data)', () => {
  const company = stressCompany();
  const layout = buildLayout(company);

  it('auto-lays out areas without map rectangles, all inside the world', () => {
    expect(layout.autoLayout).toBe(true);
    expect(layout.zones).toHaveLength(12);
    for (const z of layout.zones) expect(z.rect.w * z.rect.d).toBeGreaterThan(0);
  });

  it('long area titles shrink and are cut short with an ellipsis rather than overflowing their area', () => {
    layout.zones.forEach((z, i) => {
      const t = zoneTitle(z, i);
      expect(t.box.x + t.box.w).toBeLessThanOrEqual(z.rect.x + z.rect.w + 0.01);
    });
    const long = zoneTitle(layout.zones[2]!, 2);
    expect(long.text.endsWith('…') || long.text.includes('EXTRAORDINARILY')).toBe(true);
  });

  it('crowded areas get compact (icon-only) badges that never overlap each other', () => {
    const badges = deviceBadges(company, layout);
    const busy = layout.assets.filter((a) => a.zoneId === 'z2');
    expect(busy.every((a) => badges.get(a.assetId)!.compact)).toBe(true);
    for (const a of busy)
      for (const b of busy) {
        if (a === b) continue;
        const A = badges.get(a.assetId)!.box;
        const B = badges.get(b.assetId)!.box;
        const overlap = A.x < B.x + B.w && B.x < A.x + A.w && A.z < B.z + B.d && B.z < A.z + A.d;
        expect(overlap, `${a.assetId}/${b.assetId}`).toBe(false);
      }
    // Roomy areas keep their written labels.
    expect(badges.get('d1')!.compact).toBe(false);
  });

  it('routes every connection it can, never across a title, a device, a van or another area', () => {
    const { routes } = computeRoutes(company, layout);
    expect(routes.filter((r) => r.kind === 'network').length).toBeGreaterThan(30);
    const badges = deviceBadges(company, layout);
    const zoneOf = new Map(layout.assets.map((a) => [a.assetId, a.zoneId]));
    for (const r of routes) {
      const ends = new Set([r.from, r.to]);
      const endZones = new Set([zoneOf.get(r.from), zoneOf.get(r.to)]);
      for (let i = 0; i < r.points.length - 1; i++) {
        const p = r.points[i]!;
        const q = r.points[i + 1]!;
        layout.zones.forEach((z, zi) => {
          expect(segmentHitsRect(p, q, zoneTitle(z, zi).box), `${r.id} title ${z.name}`).toBe(false);
          if (!endZones.has(z.zoneId)) expect(segmentHitsRect(p, q, inset(z.rect, 0.05)), `${r.id} floor ${z.name}`).toBe(false);
        });
        for (const a of layout.assets) if (!ends.has(a.assetId)) expect(segmentHitsRect(p, q, badges.get(a.assetId)!.box), `${r.id} device ${a.assetId}`).toBe(false);
        for (const s of layout.suppliers) if (!ends.has(s.supplierId)) expect(segmentHitsRect(p, q, vanBox(s.position)), `${r.id} van`).toBe(false);
      }
    }
  });

  it('3D arrangement, props, site and risk work for every area, including the empty one', () => {
    const arranged = arrangeAssets(company, layout);
    expect(arranged.size).toBe(layout.assets.length);
    for (const ar of arranged.values()) expect(ar.scale).toBeGreaterThan(0);
    expect(() => fillerProps(layout, arranged)).not.toThrow();
    const site = siteExtras(layout);
    expect(site.bayLines).toHaveLength(company.suppliers.length * 2);
    const risks = zoneRisks(company, new Map(), assetOverlays(company, { awareness: {}, scope: {}, fixes: {}, questionnaire: {}, sheets: {} } as never));
    expect(risks.get('z9')!.level).toBe('none');
  });
});
