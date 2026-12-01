/**
 * The effects engine: pure functions, no React or three.js, so it is unit tested and shared by Modules A, B and C.
 *
 *   resolve  — JSON cues (selectors) → concrete cues for the selected company (positions, names, durations, texts)
 *   schedule — gives each new cue a start time after the ones already playing
 *   sceneAt  — everything the 3D layer should draw at time t, and every state that persists
 *
 * Every cue carries text events, so each effect has a screen-reader equivalent at the moment it happens; under
 * reduced motion cues are scheduled in the past, which makes them instant state changes with the same text.
 */
import type { Company } from '@/lib/schema/company';
import type { ControlKey } from '@/lib/schema/common';
import type { FxCue } from '@/lib/schema/fx';
import type { Scenario } from '@/lib/schema/scenario';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';
import { archPoint, attachPoint, carParkPoint, internetPoint, routerAsset } from '@/lib/factory/network';
import { siteExtras } from '@/lib/factory/site';
import { parseSelector, type Selector } from './select';

export type PacketKind = 'email' | 'chat' | 'data' | 'money' | 'file' | 'alert' | 'login' | 'usb' | 'sms' | 'call' | 'photo' | 'qr';
export type Walker = 'visitor' | 'staff' | 'thief';
export type MachineMode = 'running' | 'erratic' | 'stopping' | 'stopped';
export type SoundKind = 'send' | 'block' | 'alarm' | 'lock' | 'ok' | 'fail' | 'tick';
export type FixVerdict = 'best' | 'acceptable' | 'ineffective';

/** Something an effect points at: an asset, a supplier van, a person, or a place. */
export type FxNode = { key: string; name: string; pos: Vec3; assetId?: string };
export type FxEvent = { at: number; text: string; sound?: SoundKind };

export type CueBody =
  | { kind: 'flow'; packet: PacketKind; from: FxNode; to: FxNode; outcome: 'arrive' | 'bounce' | 'infect' }
  | { kind: 'spread'; from: FxNode; to: FxNode[] }
  | { kind: 'machine'; target: FxNode[]; state: MachineMode }
  | { kind: 'beacon'; target: FxNode[]; on: boolean }
  | { kind: 'lock'; target: FxNode[] }
  | { kind: 'isolate'; target: FxNode[] }
  | { kind: 'padlock'; target: FxNode[]; open: boolean }
  | { kind: 'glint'; target: FxNode }
  | { kind: 'line'; from: FxNode; to: FxNode[]; state: 'open' | 'supervised' | 'closed' }
  | { kind: 'walk'; from: FxNode; to: FxNode; who: Walker }
  // Module B
  | { kind: 'control'; control: ControlKey; verdict: FixVerdict; target: FxNode }
  | { kind: 'scope'; target: FxNode; answer: 'in' | 'out' | 'advice' }
  // Module C
  | { kind: 'spotlight'; candidates: FxNode[]; picks: FxNode[]; style: 'sweep' | 'brackets' }
  | { kind: 'radar'; target: FxNode[] }
  | { kind: 'mfa'; target: FxNode[]; ok: boolean[] };

export type Cue = CueBody & { key: string; duration: number; events: FxEvent[]; parallel?: boolean };
export type Scheduled = Cue & { start: number; end: number };

// ---------- Resolving selectors ----------

export type FxContext = { company: Company; layout: FactoryLayout };

const clean = (s: string) => s.replace(/\s*\(x\d+\)\s*$/i, '').replace(/\s*\(fictional\)\s*$/i, '');

function assetNode(ctx: FxContext, assetId: string): FxNode | null {
  const a = ctx.layout.assets.find((x) => x.assetId === assetId);
  const asset = ctx.company.assets.find((x) => x.id === assetId);
  if (!a || !asset) return null;
  return { key: assetId, name: clean(asset.name), pos: attachPoint(a), assetId };
}

function zoneCentre(ctx: FxContext, zoneId: string): FxNode | null {
  const z = ctx.layout.zones.find((x) => x.zoneId === zoneId);
  if (!z) return null;
  return { key: `zone:${zoneId}`, name: z.name, pos: [z.rect.x + z.rect.w / 2, z.elevation + 0.6, z.rect.z + z.rect.d / 2] };
}

function siteCentre(ctx: FxContext): FxNode {
  const b = ctx.layout.building;
  return { key: 'site', name: ctx.company.name, pos: [b.x + b.w / 2, 0.6, b.z + b.d / 2] };
}

/** Resolves a selector for this company. Always returns at least one node (falling back to a sensible place). */
export function resolveSelector(sel: Selector, ctx: FxContext): FxNode[] {
  const { company, layout } = ctx;
  const zonesOf = (t: string) => company.zones.filter((z) => t === 'any' || z.type === t).map((z) => z.id);
  switch (sel.kind) {
    case 'asset': {
      const zones = new Set(zonesOf(sel.zone));
      const inZone = company.assets.filter((a) => zones.has(a.zoneId));
      let list = inZone.filter((a) => sel.categories === 'any' || sel.categories.includes(a.category));
      // Fallbacks: anything in that area, then the area itself, then anything of that kind anywhere.
      if (!list.length && sel.zone !== 'any') list = sel.categories === 'any' ? [] : inZone.filter((a) => a.category !== 'Network');
      if (!list.length && sel.zone !== 'any') {
        const zid = [...zones][0];
        const c = zid ? zoneCentre(ctx, zid) : null;
        if (c) return [c];
      }
      if (!list.length) list = company.assets.filter((a) => sel.categories === 'any' || sel.categories.includes(a.category));
      const nodes = list.map((a) => assetNode(ctx, a.id)).filter((n): n is FxNode => !!n);
      if (!nodes.length) return [siteCentre(ctx)];
      if (sel.pick === 'all') return nodes;
      if (typeof sel.pick === 'number') return [nodes[Math.min(sel.pick, nodes.length) - 1] as FxNode];
      return [nodes[0] as FxNode];
    }
    case 'supplier': {
      const s = company.suppliers.find((x) => x.kind === sel.key);
      const l = s && layout.suppliers.find((x) => x.supplierId === s.id);
      if (s && l) return [{ key: `sup:${s.id}`, name: clean(s.name), pos: [l.position[0], 1.3, l.position[2]] }];
      return [{ key: 'internet', name: 'the internet', pos: internetPoint(layout, ctx.company) }];
    }
    case 'person': {
      const p = company.people.find((x) => (sel.key === 'board' ? x.isBoardLevel : x.role === sel.key));
      const l = p && layout.people.find((x) => x.personId === p.id);
      if (p && l) return [{ key: `person:${p.id}`, name: p.name, pos: [l.position[0], l.position[1] + 1.6, l.position[2]] }];
      return [siteCentre(ctx)];
    }
    case 'people': {
      const zones = new Set(zonesOf(sel.zone));
      const nodes = company.people
        .filter((p) => zones.has(p.zoneId))
        .flatMap((p) => {
          const l = layout.people.find((x) => x.personId === p.id);
          return l ? [{ key: `person:${p.id}`, name: p.name, pos: [l.position[0], l.position[1] + 1.6, l.position[2]] as Vec3 }] : [];
        });
      if (nodes.length) return nodes;
      const zid = [...zones][0];
      return [(zid && zoneCentre(ctx, zid)) || siteCentre(ctx)];
    }
    case 'zone': {
      const zid = zonesOf(sel.zone)[0];
      return [(zid && zoneCentre(ctx, zid)) || siteCentre(ctx)];
    }
    case 'router': {
      const r = routerAsset(company, layout);
      const n = r && assetNode(ctx, r.assetId);
      if (n) return [n];
      const b = layout.building;
      return [{ key: 'router', name: 'the router', pos: [b.x + b.w / 2, 2.2, b.z + 0.5] }];
    }
    case 'internet':
      return [{ key: 'internet', name: 'the internet', pos: internetPoint(layout, ctx.company) }];
    case 'carpark':
      return [{ key: 'carpark', name: 'the car park', pos: carParkPoint(layout) }];
    case 'gate': {
      const g = siteExtras(layout).gate;
      return [{ key: 'gate', name: 'the site gate', pos: [g[0], 0.6, g[1]] }];
    }
  }
}

function nodes(raw: string, ctx: FxContext): FxNode[] {
  const sel = parseSelector(raw);
  return sel ? resolveSelector(sel, ctx) : [siteCentre(ctx)];
}

// ---------- Words for each effect (also what screen readers hear) ----------

export const PACKET_NAMES: Record<PacketKind, string> = {
  email: 'Email',
  chat: 'Chat message',
  data: 'Data',
  money: 'Payment',
  file: 'File',
  alert: 'Warning',
  login: 'Sign-in request',
  usb: 'USB data',
  sms: 'Text message',
  call: 'Phone call',
  photo: 'Photo',
  qr: 'QR code scan',
};
const WALKER_NAMES: Record<Walker, string> = { visitor: 'An unknown visitor', staff: 'A member of staff', thief: 'Someone' };
const list = (ns: FxNode[]) => {
  const names = [...new Set(ns.map((n) => n.name))];
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};
const MACHINE_TEXT: Record<MachineMode, string> = {
  running: 'running normally',
  erratic: 'running erratically',
  stopping: 'winding down to a safe stop',
  stopped: 'stopped',
};

/** Resolves one JSON cue for this company. */
export function resolveCue(cue: FxCue, key: string, ctx: FxContext): Cue {
  const first = (text: string) => cue.label ?? text;
  const par = cue.parallel ? { parallel: true } : {};
  switch (cue.type) {
    case 'flow': {
      const from = nodes(cue.from, ctx)[0] as FxNode;
      const to = nodes(cue.to, ctx)[0] as FxNode;
      return { key, kind: 'flow', packet: cue.packet, from, to, outcome: 'arrive', duration: 2.2, events: [{ at: 0, text: first(`${PACKET_NAMES[cue.packet]} travels from ${from.name} to ${to.name}.`), sound: 'send' }], ...par };
    }
    case 'block': {
      const from = nodes(cue.from, ctx)[0] as FxNode;
      const to = nodes(cue.to, ctx)[0] as FxNode;
      return {
        key,
        kind: 'flow',
        packet: cue.packet,
        from,
        to,
        outcome: 'bounce',
        duration: 2.4,
        events: [
          { at: 0, text: first(`${PACKET_NAMES[cue.packet]} from ${from.name} heads for ${to.name}.`), sound: 'send' },
          { at: 0.5, text: `Blocked: it bounces off before reaching ${to.name}.`, sound: 'block' },
        ],
        ...par,
      };
    }
    case 'spread': {
      const from = nodes(cue.from, ctx)[0] as FxNode;
      const to = cue.to.flatMap((t) => nodes(t, ctx)).filter((n, i, all) => n.key !== from.key && all.findIndex((m) => m.key === n.key) === i);
      const hops = Math.max(1, to.length);
      return {
        key,
        kind: 'spread',
        from,
        to,
        duration: Math.max(1.6, hops * 1.1),
        events: [
          { at: 0, text: first(`Infection on ${from.name}.`), sound: 'alarm' },
          ...to.map((n, i) => ({ at: (i + 1) / hops - 0.001, text: `Infection spread to ${n.name}.`, sound: 'alarm' as const })),
        ],
        ...par,
      };
    }
    case 'machineState': {
      const target = nodes(cue.target, ctx);
      const d = { running: 0.6, erratic: 1.4, stopping: 3.6, stopped: 0.5 }[cue.state];
      const ev: FxEvent[] = [{ at: 0, text: first(`${list(target)}: ${MACHINE_TEXT[cue.state]}.`), sound: cue.state === 'erratic' ? 'alarm' : 'tick' }];
      if (cue.state === 'stopping') ev.push({ at: 0.999, text: `${list(target)}: stopped safely.`, sound: 'ok' });
      return { key, kind: 'machine', target, state: cue.state, duration: d, events: ev, ...par };
    }
    case 'beacon': {
      const target = nodes(cue.target, ctx);
      return { key, kind: 'beacon', target, on: cue.on, duration: 0.8, events: [{ at: 0, text: first(`Warning beacon ${cue.on ? 'on' : 'off'} at ${list(target)}.`), sound: cue.on ? 'alarm' : 'ok' }], ...par };
    }
    case 'screenLock': {
      const target = nodes(cue.target, ctx);
      return {
        key,
        kind: 'lock',
        target,
        duration: Math.max(1, target.length * 0.9),
        events: target.map((n, i) => ({ at: i / target.length, text: i === 0 ? first(`Screen locked on ${n.name}.`) : `Screen locked on ${n.name}.`, sound: 'lock' as const })),
        ...par,
      };
    }
    case 'isolate': {
      const target = nodes(cue.target, ctx);
      return { key, kind: 'isolate', target, duration: 1.6, events: [{ at: 0.5, text: first(`${list(target)} isolated from the network.`), sound: 'ok' }], ...par };
    }
    case 'padlock': {
      const target = nodes(cue.target, ctx);
      const open = cue.state === 'open';
      return {
        key,
        kind: 'padlock',
        target,
        open,
        duration: 1.2,
        events: [{ at: 0.4, text: first(open ? `The padlock on ${list(target)} opens: someone else is signed in.` : `The padlock on ${list(target)} closes: access is secured.`), sound: open ? 'fail' : 'lock' }],
        ...par,
      };
    }
    case 'glint': {
      const target = nodes(cue.target, ctx)[0] as FxNode;
      return { key, kind: 'glint', target, duration: 2.2, events: [{ at: 0, text: first(`Something catches the light in ${target.name}.`), sound: 'tick' }], ...par };
    }
    case 'remoteLine': {
      const from = nodes(cue.from, ctx)[0] as FxNode;
      const to = nodes(cue.to, ctx);
      const text = {
        open: `Remote connection from ${from.name} to ${list(to)} is open.`,
        supervised: `Remote session from ${from.name} to ${list(to)}: approved and supervised.`,
        closed: `Remote connection from ${from.name} closed.`,
      }[cue.state];
      return { key, kind: 'line', from, to, state: cue.state, duration: 1.6, events: [{ at: 0, text: first(text), sound: cue.state === 'closed' ? 'ok' : 'send' }], ...par };
    }
    case 'walk': {
      const from = nodes(cue.from, ctx)[0] as FxNode;
      const to = nodes(cue.to, ctx)[0] as FxNode;
      return { key, kind: 'walk', from, to, who: cue.who, duration: 3.4, events: [{ at: 0, text: first(`${WALKER_NAMES[cue.who]} walks from ${from.name} to ${to.name}.`), sound: cue.who === 'staff' ? 'tick' : 'alarm' }], ...par };
    }
  }
}

// ---------- Module B: fixes and scope ----------

/** What each control's animation shows, by how good the fix was (also the screen-reader text). */
export const CONTROL_TEXT: Record<ControlKey, Record<FixVerdict, string>> = {
  firewalls: { best: 'Firewall up', acceptable: 'Firewall partly up', ineffective: 'Gap in the firewall' },
  secureConfiguration: { best: 'Settings secured', acceptable: 'Some settings fixed', ineffective: 'Settings still weak' },
  securityUpdates: { best: 'Updates installed', acceptable: 'Some updates installed', ineffective: 'Updates not installed' },
  userAccessControl: { best: 'Access locked down', acceptable: 'Access partly locked down', ineffective: 'Access still open' },
  malwareProtection: { best: 'Scan: protected', acceptable: 'Scan: partly protected', ineffective: 'Scan missed it' },
};

/** A B2 fix being applied to a device: the control's own animation, which visibly fails for an ineffective fix. */
export function controlCue(ctx: FxContext, key: string, assetId: string, control: ControlKey, verdict: FixVerdict): Cue | null {
  const target = assetNode(ctx, assetId);
  if (!target) return null;
  const sound: SoundKind = verdict === 'best' ? 'ok' : verdict === 'acceptable' ? 'tick' : 'fail';
  return { key, kind: 'control', control, verdict, target, duration: 2.6, events: [{ at: 0.65, text: `${target.name}: ${CONTROL_TEXT[control][verdict].toLowerCase()}.`, sound }] };
}

export const SCOPE_TEXT = {
  in: (n: string) => `${n} is now inside the scope boundary.`,
  out: (n: string) => `${n} is left outside the scope boundary.`,
  advice: (n: string) => `${n} marked: check / seek advice.`,
} as const;

/** A B1 placement: the boundary redraws (drawn by the scope layer) and the change is announced. */
export function scopeCue(ctx: FxContext, key: string, assetId: string, answer: 'in' | 'out' | 'advice'): Cue | null {
  const target = assetNode(ctx, assetId);
  if (!target) return null;
  return { key, kind: 'scope', target, answer, duration: 0.9, events: [{ at: 0, text: SCOPE_TEXT[answer](target.name), sound: answer === 'in' ? 'ok' : 'tick' }] };
}

// ---------- Module C: the assessor's checks ----------

const nodesFor = (ctx: FxContext, ids: string[]) => [...new Set(ids)].map((id) => assetNode(ctx, id)).filter((n): n is FxNode => !!n);

/** The spotlight hops across the in-scope devices and lands on the random sample (a different style for the retest). */
export function spotlightCue(ctx: FxContext, key: string, candidateIds: string[], pickIds: string[], style: 'sweep' | 'brackets'): Cue | null {
  const candidates = nodesFor(ctx, candidateIds);
  const picks = nodesFor(ctx, pickIds);
  if (!candidates.length || !picks.length) return null;
  const text = style === 'sweep' ? `The assessor picks the sample at random: ${list(picks)}.` : `A new random sample for the retest: ${list(picks)}.`;
  return { key, kind: 'spotlight', candidates, picks, style, duration: 3.2, events: [{ at: 0, text: style === 'sweep' ? 'The assessor is choosing devices at random…' : 'Choosing a new random sample…', sound: 'tick' }, { at: 0.72, text, sound: 'ok' }] };
}

/** CEP-01: a radar sweep over what can be reached from the internet at the site edge. */
export function radarCue(ctx: FxContext, key: string, assetIds: string[]): Cue {
  let target = nodesFor(ctx, assetIds);
  if (!target.length) target = resolveSelector({ kind: 'router' }, ctx);
  return { key, kind: 'radar', target, duration: 3, events: [{ at: 0, text: `External scan: the assessor checks what the internet can reach at ${list(target)}.`, sound: 'send' }] };
}

/** CEP-03: a harmless test file sent to a sampled device: blocked (bounces) or it gets through. */
export function testFileCue(ctx: FxContext, key: string, assetId: string, blocked: boolean, parallel = false): Cue | null {
  const to = assetNode(ctx, assetId);
  if (!to) return null;
  const from = resolveSelector({ kind: 'internet' }, ctx)[0] as FxNode;
  return {
    key,
    kind: 'flow',
    packet: 'file',
    from,
    to,
    outcome: blocked ? 'bounce' : 'infect',
    duration: 2.4,
    parallel,
    events: [{ at: blocked ? 0.5 : 0.95, text: blocked ? `Test file to ${to.name}: blocked.` : `Test file to ${to.name}: it got through.`, sound: blocked ? 'block' : 'fail' }],
  };
}

/** CEP-04: a sign-in from an untrusted browser to each cloud service: prompted for MFA, or not. */
export function mfaCue(ctx: FxContext, key: string, results: { assetId: string; ok: boolean }[]): Cue | null {
  const pairs = results.flatMap((r) => {
    const n = assetNode(ctx, r.assetId);
    return n ? [{ n, ok: r.ok }] : [];
  });
  if (!pairs.length) return null;
  return {
    key,
    kind: 'mfa',
    target: pairs.map((p) => p.n),
    ok: pairs.map((p) => p.ok),
    duration: Math.max(1.4, pairs.length * 1.1),
    events: pairs.map((p, i) => ({ at: (i + 0.55) / pairs.length, text: `Sign-in to ${p.n.name} from an untrusted browser: ${p.ok ? 'MFA prompt shown' : 'no MFA prompt'}.`, sound: p.ok ? ('ok' as const) : ('fail' as const) })),
  };
}

// ---------- Collecting a scenario run's cues ----------

export type ChoiceRef = { stepId: string; choiceId: string };

/**
 * Every cue along the run so far, in order, with stable keys: each step's own cues, then the cues of the choice
 * made at that step. `pending` is a choice whose feedback is showing but which isn't committed yet.
 */
export function collectCues(scenario: Scenario, path: string[], decisions: ChoiceRef[], pending?: ChoiceRef | null): { key: string; cue: FxCue }[] {
  const out: { key: string; cue: FxCue }[] = [];
  for (const id of path) {
    const step = scenario.steps.find((s) => s.id === id);
    if (!step) continue;
    step.fx?.forEach((cue, i) => out.push({ key: `${id}#${i}`, cue }));
    if (step.type === 'decision') {
      const made = decisions.find((d) => d.stepId === id) ?? (pending?.stepId === id ? pending : undefined);
      const choice = made && step.choices.find((c) => c.id === made.choiceId);
      choice?.fx?.forEach((cue, i) => out.push({ key: `${id}/${choice.id}#${i}`, cue }));
    }
  }
  return out;
}

// ---------- Scheduling ----------

/**
 * Start times: cues seen before keep theirs; new cues queue after whatever is still playing (or start with the
 * previous cue if `parallel`). `speed` stretches durations (trainer mode plays slower). `instant` puts new cues in
 * the past: reduced motion turns every effect into an immediate state change.
 */
export function scheduleCues(cues: Cue[], known: Map<string, number>, now: number, speed: number, instant: boolean): Scheduled[] {
  let lastStart = now;
  let lastEnd = -Infinity;
  return cues.map((c) => {
    const dur = c.duration * speed;
    let start = known.get(c.key);
    if (start === undefined) start = instant ? now - 1e5 : c.parallel ? lastStart : Math.max(now, lastEnd);
    lastStart = start;
    lastEnd = Math.max(lastEnd, start + dur);
    return { ...c, start, end: start + dur };
  });
}

/** Absolute times of every text event, for announcing and logging. */
export function eventTimes(s: Scheduled[]): { key: string; time: number; text: string; sound?: SoundKind }[] {
  return s.flatMap((c) => c.events.map((e, i) => ({ key: `${c.key}@${i}`, time: c.start + e.at * (c.end - c.start), text: e.text, sound: e.sound })));
}

// ---------- The scene at time t ----------

export type Scene = {
  machines: Map<string, { mode: MachineMode; speed: number }>;
  beacons: Set<string>;
  /** Asset → 0..1 (1 = locked). */
  locks: Map<string, number>;
  /** Node keys shown as infected/compromised. */
  red: Set<string>;
  /** Word for a red node when it isn't "Infected" (e.g. a harmless test file that got through). */
  redLabel: Map<string, string>;
  /** Asset → 0..1 (ring forming; lines cut at 0.5). */
  isolated: Map<string, number>;
  padlocks: Map<string, { node: FxNode; open: boolean; p: number }>;
  lines: { key: string; from: Vec3; to: Vec3; state: 'open' | 'supervised' | 'closed'; p: number }[];
  packets: { key: string; packet: PacketKind; pos: Vec3; alpha: number; danger: boolean }[];
  pulses: { key: string; pos: Vec3 }[];
  shields: { key: string; pos: Vec3; dir: [number, number]; p: number }[];
  glints: { key: string; pos: Vec3; p: number }[];
  controls: { key: string; control: ControlKey; verdict: FixVerdict; node: FxNode; p: number }[];
  spotlights: { key: string; pos: Vec3; style: 'sweep' | 'brackets'; landed: FxNode[]; p: number }[];
  radars: { key: string; pos: Vec3; p: number }[];
  mfas: { key: string; node: FxNode; ok: boolean; p: number }[];
  /** People walking (they stay where they arrive). */
  walkers: { key: string; who: Walker; pos: Vec3; heading: number; p: number }[];
  /** A transient effect is mid-flight: keep rendering frames. */
  active: boolean;
  /** Something persistent moves (a turning beacon, a live remote line): keep rendering while motion is allowed. */
  looping: boolean;
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

export function emptyScene(): Scene {
  return { machines: new Map(), beacons: new Set(), locks: new Map(), red: new Set(), redLabel: new Map(), isolated: new Map(), padlocks: new Map(), lines: [], packets: [], pulses: [], shields: [], glints: [], controls: [], spotlights: [], radars: [], mfas: [], walkers: [], active: false, looping: false };
}

/** Machine state at time t for one asset (used every frame by the machine animation). */
export function machineAt(s: Scheduled[], assetId: string, t: number): { mode: MachineMode; speed: number } | undefined {
  let out: { mode: MachineMode; speed: number } | undefined;
  for (const c of s) {
    if (c.kind !== 'machine' || t < c.start || !c.target.some((n) => n.assetId === assetId)) continue;
    const p = clamp01((t - c.start) / Math.max(1e-6, c.end - c.start));
    if (c.state === 'stopping') out = p >= 1 ? { mode: 'stopped', speed: 0 } : { mode: 'stopping', speed: 1 - easeInOut(p) };
    else out = { mode: c.state, speed: c.state === 'stopped' ? 0 : 1 };
  }
  return out;
}

export function sceneAt(s: Scheduled[], t: number): Scene {
  const sc = emptyScene();
  for (const c of s) {
    if (t < c.start) continue;
    const span = Math.max(1e-6, c.end - c.start);
    const p = clamp01((t - c.start) / span);
    if (p < 1) sc.active = true;
    switch (c.kind) {
      case 'flow': {
        const danger = c.packet === 'money' || c.outcome === 'infect';
        if (c.outcome === 'bounce') {
          const hit = 0.55;
          if (p < 0.5) sc.packets.push({ key: c.key, packet: c.packet, pos: archPoint(c.from.pos, c.to.pos, easeInOut(p / 0.5) * hit), alpha: 1, danger });
          else if (p < 0.85) {
            const back = (p - 0.5) / 0.35;
            sc.packets.push({ key: c.key, packet: c.packet, pos: archPoint(c.from.pos, c.to.pos, hit - back * 0.2), alpha: 1 - back, danger });
          }
          if (p >= 0.3 && p < 1) {
            const a = archPoint(c.from.pos, c.to.pos, hit - 0.02);
            const b = archPoint(c.from.pos, c.to.pos, hit + 0.02);
            sc.shields.push({ key: c.key, pos: archPoint(c.from.pos, c.to.pos, hit + 0.04), dir: [b[0] - a[0], b[2] - a[2]], p: (p - 0.3) / 0.7 });
          }
        } else {
          if (p < 1) sc.packets.push({ key: c.key, packet: c.packet, pos: archPoint(c.from.pos, c.to.pos, easeInOut(p)), alpha: p > 0.9 ? (1 - p) / 0.1 : 1, danger });
          if (c.outcome === 'infect' && p >= 1) {
            sc.red.add(c.to.key);
            if (c.packet === 'file') sc.redLabel.set(c.to.key, 'Got through');
          }
        }
        break;
      }
      case 'spread': {
        sc.red.add(c.from.key);
        const hops = [c.from, ...c.to];
        const n = c.to.length;
        c.to.forEach((node, i) => {
          if (p >= (i + 1) / n - 0.001) sc.red.add(node.key);
        });
        if (p < 1 && n) {
          const i = Math.min(n - 1, Math.floor(p * n));
          const local = p * n - i;
          sc.pulses.push({ key: `${c.key}:${i}`, pos: archPoint((hops[i] as FxNode).pos, (hops[i + 1] as FxNode).pos, easeInOut(local), 1.2) });
        }
        break;
      }
      case 'machine':
        for (const n of c.target) if (n.assetId) sc.machines.set(n.assetId, machineAt([c], n.assetId, t) ?? { mode: c.state, speed: 1 });
        break;
      case 'beacon':
        for (const n of c.target) {
          if (c.on) sc.beacons.add(n.key);
          else sc.beacons.delete(n.key);
        }
        break;
      case 'lock':
        c.target.forEach((n, i) => {
          const lp = clamp01(p * c.target.length - i);
          if (lp > 0 || p >= 1) sc.locks.set(n.key, p >= 1 ? 1 : lp);
          if (lp >= 1 || p >= 1) sc.red.add(n.key);
        });
        break;
      case 'isolate':
        for (const n of c.target) sc.isolated.set(n.key, p);
        break;
      case 'padlock':
        for (const n of c.target) sc.padlocks.set(n.key, { node: n, open: c.open, p });
        break;
      case 'glint':
        sc.glints.push({ key: c.key, pos: c.target.pos, p });
        break;
      case 'line': {
        for (const to of c.to) {
          const key = `${c.from.key}>${to.key}`;
          const i = sc.lines.findIndex((l) => l.key === key);
          if (i >= 0) sc.lines.splice(i, 1);
          if (c.state === 'closed' && p >= 1) continue;
          sc.lines.push({ key, from: c.from.pos, to: to.pos, state: c.state, p });
        }
        break;
      }
      case 'control':
        if (p < 1) sc.controls.push({ key: c.key, control: c.control, verdict: c.verdict, node: c.target, p });
        break;
      case 'scope':
        break;
      case 'spotlight': {
        if (p >= 1) break;
        const shuffle = 0.7;
        if (p < shuffle && c.candidates.length) {
          // Hops between candidates, slowing down, before landing on the sample.
          const hopsN = Math.max(4, c.candidates.length);
          const k = Math.floor(Math.pow(p / shuffle, 0.7) * hopsN);
          const node = c.candidates[(k * 7 + 3) % c.candidates.length] as FxNode;
          sc.spotlights.push({ key: c.key, pos: node.pos, style: c.style, landed: [], p });
        } else sc.spotlights.push({ key: c.key, pos: c.picks[0]?.pos ?? [0, 0, 0], style: c.style, landed: c.picks, p });
        break;
      }
      case 'radar':
        if (p < 1) for (const n of c.target) sc.radars.push({ key: `${c.key}:${n.key}`, pos: n.pos, p });
        break;
      case 'walk': {
        // On foot along the ground: across first, then in (right angles, like the paths round the site).
        const a = c.from.pos;
        const b = c.to.pos;
        const corner: Vec3 = [b[0], 0, a[2]];
        const l1 = Math.abs(b[0] - a[0]);
        const l2 = Math.abs(b[2] - a[2]);
        const k = easeInOut(p) * (l1 + l2);
        const along = k <= l1;
        const pos: Vec3 = along ? [a[0] + Math.sign(b[0] - a[0]) * k, 0, a[2]] : [corner[0], 0, a[2] + Math.sign(b[2] - a[2]) * (k - l1)];
        const heading = along ? Math.atan2(Math.sign(b[0] - a[0]) || 1, 0) : Math.atan2(0, Math.sign(b[2] - a[2]) || 1);
        const i = sc.walkers.findIndex((w) => w.who === c.who);
        if (i >= 0) sc.walkers.splice(i, 1);
        sc.walkers.push({ key: c.key, who: c.who, pos, heading, p });
        break;
      }
      case 'mfa':
        c.target.forEach((n, i) => {
          const mp = clamp01(p * c.target.length - i);
          if (mp > 0 || p >= 1) sc.mfas.push({ key: `${c.key}:${n.key}`, node: n, ok: c.ok[i] ?? false, p: p >= 1 ? 1 : mp });
        });
        break;
    }
  }
  // Isolated assets are contained: no longer shown as spreading infection.
  sc.looping = sc.beacons.size > 0 || sc.lines.some((l) => l.state !== 'closed') || [...sc.machines.values()].some((m) => m.mode === 'erratic');
  return sc;
}

/** The area the camera should frame for what is happening at time t (the latest cue that has started). */
export function focusAt(s: Scheduled[], t: number): (Rect & { y: number }) | null {
  let latest: Scheduled | undefined;
  for (const c of s) if (c.start <= t && (!latest || c.start >= latest.start)) latest = c;
  if (!latest) return null;
  const pts = cueNodes(latest).map((n) => n.pos);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[2]);
  const ys = pts.map((p) => p[1]);
  const pad = 3.5;
  const x = Math.min(...xs) - pad;
  const z = Math.min(...zs) - pad;
  // Aim at the middle height of what's involved (ground ≈ 0, cloud deck ≈ 9), a little low so labels above fit.
  return { x, z, w: Math.max(...xs) + pad - x, d: Math.max(...zs) + pad - z, y: Math.max(0, Math.min(9, (Math.min(...ys) + Math.max(...ys)) / 2 - 1)) };
}

export function cueNodes(c: CueBody): FxNode[] {
  switch (c.kind) {
    case 'flow':
      return [c.from, c.to];
    case 'spread':
      return [c.from, ...c.to];
    case 'line':
      return [c.from, ...c.to];
    case 'walk':
      return [c.from, c.to];
    case 'glint':
    case 'control':
    case 'scope':
      return [c.target];
    case 'spotlight':
      return c.candidates;
    default:
      return c.target;
  }
}
