/**
 * The factory's network as the animations draw it: every device talks to the router, the router talks to the
 * cloud services and to the internet. Pure and deterministic, built from the layout, so it works for any company.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetLayout, FactoryLayout, Vec3 } from './layout';
import { carParkSpot } from './site';
import { cloudPath3d } from './cloud';

/** The site's internet router: the first network device in the office, else the first network device anywhere. */
export function routerAsset(company: Company, layout: FactoryLayout): AssetLayout | undefined {
  const office = new Set(company.zones.filter((z) => z.type === 'office').map((z) => z.id));
  const net = layout.assets.filter((a) => a.category === 'Network');
  return net.find((a) => office.has(a.zoneId)) ?? net[0];
}

/** Where "the internet" sits in the 3D picture: straight above the site router (the link rises vertically). */
export function internetPoint(layout: FactoryLayout, company?: Company): Vec3 {
  const router = company ? routerAsset(company, layout) : undefined;
  if (router) return [router.position[0], 7.5, router.position[2]];
  const b = layout.bounds;
  return [b.x - 3, 6.5, b.z - 1];
}

/** The car park (to the right of the building in the 3D site). */
export function carParkPoint(layout: FactoryLayout): Vec3 {
  return carParkSpot(layout);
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

export type NetEdge = { from: Vec3; to: Vec3; fromId?: string; toId?: string; /** Explicit path (lines to the cloud's tiles), instead of a tray path. */ path?: Vec3[] };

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
  for (const a of layout.assets) {
    const onCloud = hubId ? cloudPath3d(layout, hubId, a.assetId) : null;
    if (onCloud) edges.push({ from: hub, to: a.position, fromId: hubId, toId: a.assetId, path: [...onCloud.ground, ...onCloud.face] });
    else if (a.category === 'Cloud') edges.push({ from: hub, to: attachPoint(a), fromId: hubId, toId: a.assetId });
  }
  edges.push({ from: hub, to: internetPoint(layout, company), fromId: hubId });
  return edges;
}

/**
 * The overhead cable-tray path between two points: straight up, along x, along z, straight down. Right angles only,
 * never a long arc across the site. When the two points are stacked (router → internet), it's one vertical run.
 */
export function trayPath(from: Vec3, to: Vec3, lift = 2): Vec3[] {
  if (Math.abs(from[0] - to[0]) < 1e-3 && Math.abs(from[2] - to[2]) < 1e-3) return [from, to];
  const h = Math.max(from[1], to[1]) + lift;
  const pts: Vec3[] = [from, [from[0], h, from[2]], [to[0], h, from[2]], [to[0], h, to[2]], to];
  return pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1]![0]) + Math.abs(p[1] - pts[i - 1]![1]) + Math.abs(p[2] - pts[i - 1]![2]) > 1e-3);
}

/** Point at fraction t (0..1) along the tray path between two points (packets and pulses travel this way). */
export function archPoint(from: Vec3, to: Vec3, t: number, lift = 2): Vec3 {
  const pts = trayPath(from, to, lift);
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1], p[2] - pts[i]![2]));
  const total = lens.reduce((a, b) => a + b, 0);
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < lens.length; i++) {
    const len = lens[i]!;
    if (want <= len || i === lens.length - 1) {
      const k = len ? Math.min(1, want / len) : 0;
      const a = pts[i]!;
      const b = pts[i + 1]!;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
    want -= len;
  }
  return to;
}
