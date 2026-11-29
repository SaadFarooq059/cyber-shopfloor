import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { buildLayout, CLOUD_HEIGHT, WORLD_W } from '@/lib/factory/layout';
import { sampleCompany } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());
const inside = (p: [number, number, number], r: { x: number; z: number; w: number; d: number }) =>
  p[0] >= r.x && p[0] <= r.x + r.w && p[2] >= r.z && p[2] <= r.z + r.d;

describe('factory layout', () => {
  it('maps every zone, asset, person and supplier', () => {
    const c = company();
    const l = buildLayout(c);
    expect(l.autoLayout).toBe(false);
    expect(l.zones).toHaveLength(c.zones.length);
    expect(l.assets).toHaveLength(c.assets.length);
    expect(l.people).toHaveLength(c.people.length);
    expect(l.suppliers).toHaveLength(c.suppliers.length);
  });
  it('uses map percentages, floats cloud zones and keeps field zones outside the building', () => {
    const l = buildLayout(company());
    const office = l.zones.find((z) => z.zoneId === 'z-office')!;
    expect(office.rect.x).toBeCloseTo((4 / 100) * WORLD_W - WORLD_W / 2);
    expect(l.zones.find((z) => z.type === 'cloud')!.elevation).toBe(CLOUD_HEIGHT);
    const field = l.zones.find((z) => z.type === 'field')!;
    expect(field.rect.z).toBeGreaterThanOrEqual(l.building.z + l.building.d);
  });
  it('puts assets and people inside their own zone', () => {
    const l = buildLayout(company());
    const zone = (id: string) => l.zones.find((z) => z.zoneId === id)!.rect;
    for (const a of l.assets) expect(inside(a.position, zone(a.zoneId)), a.assetId).toBe(true);
    for (const p of l.people) expect(inside(p.position, zone(p.zoneId)), p.personId).toBe(true);
    expect(l.assets.find((a) => a.assetId === 'a-m365')!.position[1]).toBe(CLOUD_HEIGHT);
  });
  it('links supplier vans to the assets they access, outside the site', () => {
    const l = buildLayout(company());
    const cnc = l.suppliers.find((s) => s.supplierId === 's-cnc')!;
    expect(cnc.links.map((x) => x.assetId)).toEqual(['a-cnc-saw', 'a-remote-tool']);
    for (const s of l.suppliers) expect(s.position[0]).toBeLessThan(l.building.x);
  });
  it('auto-lays out zones without map data, with no overlaps, and pushes field zones out front', () => {
    const c = company();
    c.zones.forEach((z) => delete z.map);
    const l = buildLayout(c);
    expect(l.autoLayout).toBe(true);
    const rects = l.zones.map((z) => z.rect);
    rects.forEach((a, i) =>
      rects.slice(i + 1).forEach((b) => {
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
        expect(overlap).toBe(false);
      }),
    );
    const field = l.zones.find((z) => z.type === 'field')!;
    expect(field.rect.z).toBeGreaterThanOrEqual(l.building.z + l.building.d);
  });
  it('is deterministic', () => {
    expect(buildLayout(company())).toEqual(buildLayout(company()));
  });
});
