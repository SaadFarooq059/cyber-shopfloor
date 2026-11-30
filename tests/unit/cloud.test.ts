/**
 * The cloud pictogram (lib/factory/cloud.ts) and the camera fit (lib/factory/camera.ts): tiles evenly spaced inside
 * the cloud for any number of services (0 to 10) and long names, lines on its face never crossing a tile or the sign,
 * both views placed sensibly, and the default camera keeping the whole site and the cloud on screen. Dummy data.
 */
import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { buildLayout } from '@/lib/factory/layout';
import { cloudShape, entryX, facePath, planBox, planCloud, serviceIcon, shortServiceName, type CloudShape, type Pt2 } from '@/lib/factory/cloud';
import { modelFor } from '@/lib/factory/arrange';
import { fitPoints, project } from '@/lib/factory/camera';
import { computeRoutes, deviceBadges, inset, segmentHitsRect, zoneTitle } from '@/lib/factory/routing';
import type { Vec3 } from '@/lib/factory/layout';
import { sampleCompany } from './fixtures';

const LONG = 'Extraordinarily long hosted customer relationship and quotation management platform (cloud)';

function inPolygon([x, y]: Pt2, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const tilesOf = (n: number) => Array.from({ length: n }, (_, i) => ({ assetId: `c${i}`, name: i % 3 === 0 ? LONG : `Service ${i + 1}`, category: 'Cloud' as const }));
const rectOf = (t: { x: number; y: number; w: number; h: number }) => ({ x: t.x - t.w / 2, z: t.y, w: t.w, d: t.h });

function checkShape(shape: CloudShape) {
  // Evenly spaced within each row, inside the silhouette, never overlapping.
  const rows = new Map<number, number[]>();
  for (const t of shape.tiles) rows.set(t.y, [...(rows.get(t.y) ?? []), t.x]);
  for (const xs of rows.values()) {
    xs.sort((a, b) => a - b);
    for (let i = 2; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeCloseTo(xs[1]! - xs[0]!, 2);
  }
  for (const t of shape.tiles) {
    for (const [cx, cy] of [
      [t.x - t.w / 2, t.y],
      [t.x + t.w / 2, t.y],
      [t.x - t.w / 2, t.y + t.h],
      [t.x + t.w / 2, t.y + t.h],
    ] as Pt2[])
      expect(inPolygon([cx, cy], shape.outline), `${t.assetId} corner inside the cloud`).toBe(true);
    for (const o of shape.tiles) if (o !== t) expect(segmentHitsRect([t.x, t.y + t.h / 2], [t.x, t.y + t.h / 2], rectOf(o))).toBe(false);
  }
  // Lines on the face (from either entry side) reach their own tile without crossing another tile or the sign.
  const sign = { x: -shape.sign.w / 2, z: -shape.sign.h / 2, w: shape.sign.w, d: shape.sign.h };
  for (const side of [-100, 100, 0]) {
    const ex = entryX(shape, side);
    for (const t of shape.tiles) {
      const path = facePath(shape, t, ex);
      for (let i = 0; i < path.length - 1; i++) {
        const p = path[i]!;
        const q = path[i + 1]!;
        expect(Math.abs(p[0] - q[0]) < 1e-6 || Math.abs(p[1] - q[1]) < 1e-6, 'right angles').toBe(true);
        if (shape.sign.w) expect(segmentHitsRect(p, q, sign), `${t.assetId} line misses the sign`).toBe(false);
        for (const o of shape.tiles) if (o !== t) expect(segmentHitsRect(p, q, rectOf(o)), `${t.assetId} line misses ${o.assetId}`).toBe(false);
      }
    }
  }
}

describe('cloud pictogram', () => {
  it('short service names', () => {
    expect(shortServiceName('Email & office suite (cloud)')).toBe('Email & office');
    expect(shortServiceName('ERP (orders, hire fleet, production)')).toBe('ERP');
    expect(shortServiceName('Customer hire portal')).toBe('Hire portal');
    expect(shortServiceName('Accounts system')).toBe('Accounts');
  });

  it('tile icons match the 3D service models', () => {
    const want = { serviceMail: 'mail', serviceErp: 'database', serviceWeb: 'web', service: 'cloud' } as const;
    for (const name of ['Email & office suite (cloud)', 'ERP (orders)', 'Customer hire portal', 'Wholesale ordering portal', 'Accounts system', 'Payroll', 'Shared files'])
      expect(serviceIcon(name, 'Cloud'), name).toBe(want[modelFor(name, 'Cloud') as keyof typeof want]);
  });

  for (const n of [0, 1, 2, 3, 5, 7, 10])
    for (const rows of [1, 2] as const)
      for (const home of ['side', 'below'] as const)
        it(`${n} services, ${rows} row(s), home tile ${home}: tiles inside, evenly spaced, lines clear`, () => {
          const shape = cloudShape({ tiles: tilesOf(n), signText: '05 CLOUD & REMOTE WORKING WITH A VERY LONG AREA NAME INDEED', home: ['Laptops'] }, { rows, home, homeSide: 1 });
          expect(shape.tiles).toHaveLength(n);
          checkShape(shape);
          expect(shape.sign.w).toBeLessThanOrEqual(12);
          // The home tile is outside the cloud body.
          const h = shape.home!;
          expect(inPolygon([h.x, h.y + h.h / 2], shape.outline)).toBe(false);
        });

  it('the plan cloud fits inside its area, for a tall and a wide area', () => {
    for (const rect of [
      { x: 0, z: 0, w: 14.4, d: 9 },
      { x: -20, z: -17, w: 44, d: 4.5 },
    ]) {
      const { shape, place } = planCloud({ tiles: tilesOf(4), signText: '', home: ['Tablets'] }, rect, 1);
      const b = shape.bbox;
      const box = planBox(place, (b.x0 + b.x1) / 2, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      expect(box.x).toBeGreaterThanOrEqual(rect.x - 1e-6);
      expect(box.z).toBeGreaterThanOrEqual(rect.z - 1e-6);
      expect(box.x + box.w).toBeLessThanOrEqual(rect.x + rect.w + 1e-6);
      expect(box.z + box.d).toBeLessThanOrEqual(rect.z + rect.d + 1e-6);
    }
  });
});

/** The sample company with `n` cloud services (dummy data), long names on some. */
function withCloud(n: number): Company {
  const base = sampleCompany();
  const keep = base.assets.filter((a: { category: string }) => a.category !== 'Cloud');
  const gone = new Set(base.assets.filter((a: { category: string }) => a.category === 'Cloud').map((a: { id: string }) => a.id));
  const cloud = Array.from({ length: n }, (_, i) => ({
    id: `cloud${i}`,
    zoneId: 'z-cloud',
    name: i % 2 ? `Service ${i + 1}` : LONG,
    category: 'Cloud',
    description: 'Dummy service.',
    internetConnected: true,
    scopeHint: 'likelyInScope',
    scopeRationale: 'Dummy.',
    findings: [],
  }));
  // Drop references to the services removed (suppliers, data, sample, scenarios' asset lists).
  const scrub = (v: unknown): unknown =>
    Array.isArray(v) ? v.filter((x) => !(typeof x === 'string' && gone.has(x))).map(scrub) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => !(typeof x === 'string' && gone.has(x))).map(([k, x]) => [k, scrub(x)])) : v;
  const scrubbed = scrub({ ...base, assets: keep }) as Record<string, unknown>;
  return CompanySchema.parse({ ...scrubbed, assets: [...(scrubbed.assets as unknown[]), ...cloud], plus: undefined });
}

describe('cloud in both views, any number of services (dummy data)', () => {
  for (const n of [0, 1, 4, 10]) {
    const company = withCloud(n);
    it(`${n} services: plan routes stay clear and the scene puts every tile on the cloud`, () => {
      const plan = buildLayout(company);
      const scene = buildLayout(company, 'scene');
      expect(plan.cloud?.plan.shape.tiles).toHaveLength(n);
      const zone = plan.zones.find((z) => z.kind === 'cloud')!;
      for (const t of plan.cloud!.plan.shape.tiles) {
        const a = plan.assets.find((x) => x.assetId === t.assetId)!;
        expect(a.position[0]).toBeGreaterThan(zone.rect.x);
        expect(a.position[0]).toBeLessThan(zone.rect.x + zone.rect.w);
        expect(a.position[2]).toBeGreaterThan(zone.rect.z);
        expect(a.position[2]).toBeLessThan(zone.rect.z + zone.rect.d);
        // In the scene: above the walls, behind the front of the building.
        const s = scene.assets.find((x) => x.assetId === t.assetId)!;
        expect(s.position[1]).toBeGreaterThan(3);
        expect(s.position[2]).toBeLessThan(scene.building.z + 1);
      }
      // Routes: right angles, never across another area, a title or another device.
      const { routes } = computeRoutes(company, plan);
      const badges = deviceBadges(company, plan);
      const zoneOf = new Map(plan.assets.map((a) => [a.assetId, a.zoneId]));
      expect(routes.filter((r) => r.kind === 'cloud')).toHaveLength(n);
      for (const r of routes) {
        const ends = new Set([r.from, r.to]);
        const endZones = new Set([zoneOf.get(r.from), zoneOf.get(r.to)]);
        for (let i = 0; i < r.points.length - 1; i++) {
          const p = r.points[i]!;
          const q = r.points[i + 1]!;
          expect(Math.abs(p[0] - q[0]) < 1e-6 || Math.abs(p[1] - q[1]) < 1e-6).toBe(true);
          plan.zones.forEach((z, zi) => {
            expect(segmentHitsRect(p, q, zoneTitle(z, zi).box), `${r.id} title ${z.name}`).toBe(false);
            if (!endZones.has(z.zoneId)) expect(segmentHitsRect(p, q, inset(z.rect, 0.05)), `${r.id} floor ${z.name}`).toBe(false);
          });
          for (const a of plan.assets) if (!ends.has(a.assetId)) expect(segmentHitsRect(p, q, badges.get(a.assetId)!.box), `${r.id} device ${a.assetId}`).toBe(false);
        }
      }
    });
  }

  it('the default camera keeps the whole site and the cloud on screen, on a laptop and a phone', () => {
    const scene = buildLayout(withCloud(10), 'scene');
    const b = scene.bounds;
    const box = scene.cloud!.scene.place.box;
    const corners = (min: Vec3, max: Vec3) => [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z) => [x, y, z] as Vec3)));
    const pts = [...corners([b.x - 5, 0, b.z], [b.x + b.w, 0.5, b.z + b.d]), ...corners(box.min, box.max)];
    for (const aspect of [1280 / 640, 375 / 460, 1]) {
      const vfov = (45 * Math.PI) / 180;
      const fit = fitPoints(pts, vfov, aspect, 1.08);
      for (const p of pts) {
        const [sx, sy] = project(p, fit, vfov, aspect);
        expect(Math.abs(sx)).toBeLessThanOrEqual(1);
        expect(Math.abs(sy)).toBeLessThanOrEqual(1);
      }
      // Snug: something reaches near the edge (no wasted zoom).
      const reach = Math.max(...pts.map((p) => Math.max(...project(p, fit, vfov, aspect).map(Math.abs))));
      expect(reach).toBeGreaterThan(0.85);
    }
  });
});
