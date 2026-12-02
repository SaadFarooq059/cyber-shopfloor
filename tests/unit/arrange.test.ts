import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildLayout } from '@/lib/factory/layout';
import { arrangeAssets, fillerProps, modelFor, PROP_FOOTPRINT, unitCount } from '@/lib/factory/arrange';
import { siteExtras } from '@/lib/factory/site';

const { companies } = loadValidContent();

describe('3D models and arrangement', () => {
  it('picks a model from the device name, within its category', () => {
    expect(modelFor('CAD workstations (x4)', 'IT')).toBe('workstation');
    expect(modelFor('Sales & hire laptops (x12)', 'IT')).toBe('laptopDesk');
    expect(modelFor('Label printing PC', 'IT')).toBe('printerPc');
    expect(modelFor('Café and shop tills', 'IT')).toBe('till');
    expect(modelFor('CNC panel saw controller', 'OT')).toBe('cncSaw');
    expect(modelFor('Welding line PLC', 'OT')).toBe('weldCell');
    expect(modelFor('Tunnel oven line controller', 'OT')).toBe('oven');
    expect(modelFor('Dough mixer control panel', 'OT')).toBe('mixer');
    expect(modelFor('Vendor remote support connection', 'Network')).toBe('remoteBox');
    expect(modelFor('Office router and Wi-Fi', 'Network')).toBe('rack');
    expect(modelFor('Dispatch tablets (x3)', 'Mobile')).toBe('tabletDock');
    expect(modelFor('ERP (orders, hire fleet, production)', 'Cloud')).toBe('serviceErp');
    expect(modelFor('Chiller temperature sensors', 'IoT')).toBe('chillerSensor');
    // A keyword from another category never applies: a "portal" sensor is still a sensor.
    expect(modelFor('Portal gate sensor', 'IoT')).toBe('sensorPost');
    expect(modelFor('Something unusual', 'OT')).toBe('machine');
  });

  it('counts units from "(xN)", capped', () => {
    expect(unitCount('Finance PCs (x3)')).toBe(3);
    expect(unitCount('Sales & hire laptops (x12)')).toBe(6);
    expect(unitCount('Office router')).toBe(1);
  });

  it.each(companies.map((c) => [c.name, c] as const))('%s: every cluster fits inside its area and props never sit on devices', (_n, company) => {
    const layout = buildLayout(company);
    const arranged = arrangeAssets(company, layout);
    expect(arranged.size).toBe(layout.assets.length);
    for (const a of layout.assets) {
      const ar = arranged.get(a.assetId)!;
      const z = layout.zones.find((x) => x.zoneId === a.zoneId)!.rect;
      expect(ar.scale).toBeGreaterThan(0);
      expect(ar.units.length).toBeGreaterThan(0);
      expect(a.position[0] - ar.half[0]).toBeGreaterThanOrEqual(z.x - 0.01);
      expect(a.position[0] + ar.half[0]).toBeLessThanOrEqual(z.x + z.w + 0.01);
      expect(a.position[2] - ar.half[1]).toBeGreaterThanOrEqual(z.z - 0.01);
      expect(a.position[2] + ar.half[1]).toBeLessThanOrEqual(z.z + z.d + 0.01);
    }
    const props = fillerProps(layout, arranged);
    for (const p of props) {
      const fp = PROP_FOOTPRINT[p.model];
      const [w, d] = p.rotY ? [fp.d, fp.w] : [fp.w, fp.d];
      for (const a of layout.assets.filter((x) => x.zoneId === p.zoneId)) {
        const ar = arranged.get(a.assetId)!;
        const apart = Math.abs(p.x - a.position[0]) >= w / 2 + ar.half[0] || Math.abs(p.z - a.position[2]) >= d / 2 + ar.half[1];
        expect(apart, `${p.model} on ${a.assetId}`).toBe(true);
      }
    }
  });

  it.each(companies.map((c) => [c.name, c] as const))('%s: the site has a road, a gate in the fence and a bay for every van', (_n, company) => {
    const layout = buildLayout(company);
    const site = siteExtras(layout);
    expect(site.road.x + site.road.w).toBeLessThanOrEqual(site.fenceX);
    expect(site.bayLines).toHaveLength(layout.suppliers.length * 2);
    for (const s of layout.suppliers) expect(s.position[0]).toBeGreaterThan(site.fenceX);
    expect(site.cars.length).toBeGreaterThan(0);
  });
});
