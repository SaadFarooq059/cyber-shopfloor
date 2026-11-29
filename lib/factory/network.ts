/**
 * The factory's network as the animations draw it: every device talks to the router, the router talks to the
 * cloud services and to the internet. Pure and deterministic, built from the layout, so it works for any company.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetLayout, FactoryLayout, Vec3 } from './layout';

/** The site's internet router: the first network device in the office, else the first network device anywhere. */
export function routerAsset(company: Company, layout: FactoryLayout): AssetLayout | undefined {
  const office = new Set(company.zones.filter((z) => z.type === 'office').map((z) => z.id));
  const net = layout.assets.filter((a) => a.category === 'Network');
  return net.find((a) => office.has(a.zoneId)) ?? net[0];
}

/** Where "the internet" sits in the picture: high up beyond the supplier vans at the site edge. */
export function internetPoint(layout: FactoryLayout): Vec3 {
  const b = layout.bounds;
  return [b.x - 3, 6.5, b.z - 1];
}

/** The car park: outside the building, in front of its left-hand side. */
export function carParkPoint(layout: FactoryLayout): Vec3 {
  const b = layout.building;
  return [b.x + Math.min(4, b.w * 0.15), 0, b.z + b.d + 1.4];
}

/** Height on an asset where lines and packets attach (top of the model). */
export function attachY(a: AssetLayout): number {
  const h = { IT: 1.25, OT: 1.5, Network: 1.9, Mobile: 1.1, Cloud: 0.6, IoT: 1.4 }[a.category];
  return a.position[1] + h;
}

export function attachPoint(a: AssetLayout): Vec3 {
  return [a.position[0], attachY(a), a.position[2]];
}

/** Router position used when a model has no network device: the centre of the building's back wall. */
function fallbackHub(layout: FactoryLayout): Vec3 {
  const b = layout.building;
  return [b.x + b.w / 2, 2.2, b.z + 0.5];
}

export type NetEdge = { from: Vec3; to: Vec3; fromId?: string; toId?: string };

/** Device → router, router → each cloud service, router → internet. */
export function networkEdges(company: Company, layout: FactoryLayout): NetEdge[] {
  const router = routerAsset(company, layout);
  const hub = router ? attachPoint(router) : fallbackHub(layout);
  const hubId = router?.assetId;
  const edges: NetEdge[] = [];
  for (const a of layout.assets) {
    if (a.assetId === hubId || a.category === 'Cloud') continue;
    // Field devices (IoT in customers' units) reach the cloud directly, not through the site router.
    const zone = layout.zones.find((z) => z.zoneId === a.zoneId);
    if (zone?.kind === 'field') continue;
    edges.push({ from: attachPoint(a), to: hub, fromId: a.assetId, toId: hubId });
  }
  for (const a of layout.assets) if (a.category === 'Cloud') edges.push({ from: hub, to: attachPoint(a), fromId: hubId, toId: a.assetId });
  edges.push({ from: hub, to: internetPoint(layout), fromId: hubId });
  return edges;
}

/** Point on the arched path between two points (the same arch the lines are drawn with). t in 0..1. */
export function archPoint(from: Vec3, to: Vec3, t: number, lift = 2): Vec3 {
  const mx = (from[0] + to[0]) / 2;
  const my = Math.max(from[1], to[1]) + lift;
  const mz = (from[2] + to[2]) / 2;
  const u = 1 - t;
  return [u * u * from[0] + 2 * u * t * mx + t * t * to[0], u * u * from[1] + 2 * u * t * my + t * t * to[1], u * u * from[2] + 2 * u * t * mz + t * t * to[2]];
}
