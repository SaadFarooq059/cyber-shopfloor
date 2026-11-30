/**
 * Low-poly models built from simple geometry (SPEC §16). No downloaded models, textures or fonts.
 * Each model is a list of parts (colours are mapped to dark greys in geometry.ts, so plant reads as black/grey machinery; `keep` parts stay as given); Factory3D merges a model's parts into ONE geometry with vertex
 * colours and draws every asset of that category with one instanced draw call.
 */
import type { AssetCategory } from '@/lib/schema/common';
import type { ModelKey, PropKey } from '@/lib/factory/arrange';

export type Part = {
  geo: 'box' | 'cyl' | 'sphere';
  /** box: [w,h,d]; cyl: [rTop, rBottom, h]; sphere: [r] */
  args: number[];
  offset: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  /** Keep the colour as given instead of mapping it to a machine grey (safety-yellow paint, tinted torsos). */
  keep?: boolean;
};

const DARK = '#1f2937';
const STEEL = '#64748b';

export const ASSET_MODELS: Record<AssetCategory, Part[]> = {
  // Workstation: desk, monitor on a stand, keyboard, tower and chair
  IT: [
    { geo: 'box', args: [1.4, 0.07, 0.75], offset: [0, 0.74, 0], color: '#c9a77c' },
    { geo: 'box', args: [0.06, 0.72, 0.06], offset: [-0.64, 0.36, -0.31], color: STEEL },
    { geo: 'box', args: [0.06, 0.72, 0.06], offset: [0.64, 0.36, -0.31], color: STEEL },
    { geo: 'box', args: [0.06, 0.72, 0.06], offset: [-0.64, 0.36, 0.31], color: STEEL },
    { geo: 'box', args: [0.06, 0.72, 0.06], offset: [0.64, 0.36, 0.31], color: STEEL },
    { geo: 'box', args: [0.26, 0.02, 0.18], offset: [0, 0.79, -0.18], color: DARK },
    { geo: 'box', args: [0.05, 0.22, 0.05], offset: [0, 0.9, -0.2], color: DARK },
    { geo: 'box', args: [0.72, 0.44, 0.04], offset: [0, 1.2, -0.2], color: '#111827' },
    { geo: 'box', args: [0.66, 0.38, 0.01], offset: [0, 1.2, -0.175], color: '#60a5fa' },
    { geo: 'box', args: [0.46, 0.02, 0.15], offset: [0, 0.785, 0.12], color: '#334155' },
    { geo: 'box', args: [0.2, 0.46, 0.44], offset: [0.48, 0.23, -0.05], color: '#475569' },
    { geo: 'cyl', args: [0.24, 0.24, 0.07], offset: [0, 0.48, 0.62], color: DARK },
    { geo: 'box', args: [0.42, 0.4, 0.06], offset: [0, 0.74, 0.85], color: DARK },
    { geo: 'cyl', args: [0.04, 0.04, 0.44], offset: [0, 0.23, 0.62], color: STEEL },
  ],
  // Machine tool: plinth, guarded body with window, control cabinet with HMI, stack light
  OT: [
    { geo: 'box', args: [2.0, 0.14, 1.25], offset: [0, 0.07, 0], color: '#374151' },
    { geo: 'box', args: [1.7, 0.9, 1.05], offset: [-0.1, 0.59, 0], color: '#f2b42c' },
    { geo: 'box', args: [1.72, 0.1, 1.07], offset: [-0.1, 0.19, 0], color: '#111827' },
    { geo: 'box', args: [0.85, 0.45, 0.02], offset: [-0.25, 0.68, 0.53], color: '#1e293b' },
    { geo: 'box', args: [1.2, 0.3, 0.75], offset: [-0.1, 1.19, 0], color: '#e5a21a' },
    { geo: 'box', args: [0.38, 1.35, 0.55], offset: [0.96, 0.82, 0.1], color: '#e5e7eb' },
    { geo: 'box', args: [0.26, 0.2, 0.02], offset: [0.96, 1.15, 0.385], color: '#16a34a' },
    { geo: 'cyl', args: [0.035, 0.035, 0.35], offset: [0.96, 1.67, 0.1], color: STEEL },
    { geo: 'cyl', args: [0.07, 0.07, 0.09], offset: [0.96, 1.88, 0.1], color: '#ef4444' },
    { geo: 'cyl', args: [0.07, 0.07, 0.09], offset: [0.96, 1.97, 0.1], color: '#f59e0b' },
    { geo: 'cyl', args: [0.07, 0.07, 0.09], offset: [0.96, 2.06, 0.1], color: '#22c55e' },
  ],
  // Network cabinet: rack with glass door, LED rows and a small antenna
  Network: [
    { geo: 'box', args: [0.78, 1.95, 0.82], offset: [0, 0.975, 0], color: '#1f2937' },
    { geo: 'box', args: [0.66, 1.78, 0.02], offset: [0, 0.98, 0.415], color: '#334155' },
    { geo: 'box', args: [0.5, 0.035, 0.01], offset: [0, 1.55, 0.43], color: '#4ade80' },
    { geo: 'box', args: [0.5, 0.035, 0.01], offset: [0, 1.3, 0.43], color: '#60a5fa' },
    { geo: 'box', args: [0.5, 0.035, 0.01], offset: [0, 1.05, 0.43], color: '#4ade80' },
    { geo: 'box', args: [0.5, 0.035, 0.01], offset: [0, 0.8, 0.43], color: '#60a5fa' },
    { geo: 'cyl', args: [0.015, 0.015, 0.4], offset: [0.25, 2.15, 0], color: STEEL },
  ],
  // Tablet on a dock, on a small table
  Mobile: [
    { geo: 'cyl', args: [0.05, 0.12, 0.82], offset: [0, 0.41, 0], color: STEEL },
    { geo: 'box', args: [0.7, 0.04, 0.5], offset: [0, 0.84, 0], color: '#c9a77c' },
    { geo: 'box', args: [0.46, 0.1, 0.22], offset: [0, 0.91, -0.05], color: '#334155' },
    { geo: 'box', args: [0.44, 0.31, 0.025], offset: [0, 1.08, -0.06], rotation: [-0.35, 0, 0], color: '#111827' },
    { geo: 'box', args: [0.39, 0.26, 0.01], offset: [0, 1.085, -0.045], rotation: [-0.35, 0, 0], color: '#67e8f9' },
  ],
  // Cloud service: small server block under a cloud
  Cloud: [
    { geo: 'box', args: [0.55, 0.35, 0.55], offset: [0, 0.175, 0], color: '#cbd5e1' },
    { geo: 'box', args: [0.4, 0.03, 0.01], offset: [0, 0.22, 0.28], color: '#22c55e' },
    { geo: 'sphere', args: [0.5], offset: [0, 1.25, 0], color: '#ffffff' },
    { geo: 'sphere', args: [0.4], offset: [-0.5, 1.1, 0.05], color: '#f1f5f9' },
    { geo: 'sphere', args: [0.42], offset: [0.5, 1.12, -0.05], color: '#f1f5f9' },
    { geo: 'sphere', args: [0.33], offset: [0.15, 1.05, 0.35], color: '#ffffff' },
    { geo: 'cyl', args: [0.03, 0.03, 0.55], offset: [0, 0.62, 0], color: '#94a3b8' },
  ],
  // Smart sensor on a post
  IoT: [
    { geo: 'cyl', args: [0.18, 0.2, 0.05], offset: [0, 0.025, 0], color: '#475569' },
    { geo: 'cyl', args: [0.04, 0.05, 1.25], offset: [0, 0.65, 0], color: STEEL },
    { geo: 'box', args: [0.3, 0.22, 0.18], offset: [0, 1.32, 0], color: '#16a34a' },
    { geo: 'box', args: [0.14, 0.05, 0.01], offset: [0, 1.34, 0.095], color: '#dcfce7' },
    { geo: 'cyl', args: [0.012, 0.012, 0.35], offset: [0.1, 1.6, 0], color: '#111827' },
    { geo: 'sphere', args: [0.04], offset: [0.1, 1.78, 0], color: '#f43f5e' },
  ],
};

/** Torso (tinted per role with instance colours) and the rest of the figure (vertex colours). */
export const PERSON_TORSO: Part[] = [
  { geo: 'box', args: [0.42, 0.48, 0.26], offset: [0, 0.82, 0], color: '#ffffff', keep: true },
  { geo: 'box', args: [0.12, 0.42, 0.14], offset: [-0.28, 0.82, 0], color: '#ffffff', keep: true },
  { geo: 'box', args: [0.12, 0.42, 0.14], offset: [0.28, 0.82, 0], color: '#ffffff', keep: true },
];
export const PERSON_REST: Part[] = [
  { geo: 'box', args: [0.15, 0.56, 0.18], offset: [-0.1, 0.29, 0], color: '#1f2937' },
  { geo: 'box', args: [0.15, 0.56, 0.18], offset: [0.1, 0.29, 0], color: '#1f2937' },
  { geo: 'sphere', args: [0.17], offset: [0, 1.25, 0], color: '#e8c39e' },
];

export const VAN_PARTS: Part[] = [
  { geo: 'box', args: [1.05, 1.05, 1.8], offset: [0, 0.78, -0.25], color: '#f8fafc' },
  { geo: 'box', args: [1.07, 0.12, 1.82], offset: [0, 0.62, -0.25], color: '#1d4ed8' },
  { geo: 'box', args: [1.0, 0.82, 0.68], offset: [0, 0.66, 0.97], color: '#f1f5f9' },
  { geo: 'box', args: [0.9, 0.34, 0.02], offset: [0, 0.86, 1.31], color: '#1e293b' },
  { geo: 'box', args: [0.18, 0.08, 0.02], offset: [-0.36, 0.42, 1.315], color: '#fde68a' },
  { geo: 'box', args: [0.18, 0.08, 0.02], offset: [0.36, 0.42, 1.315], color: '#fde68a' },
  { geo: 'cyl', args: [0.2, 0.2, 1.1], offset: [0, 0.2, -0.7], rotation: [0, 0, Math.PI / 2], color: '#111827' },
  { geo: 'cyl', args: [0.2, 0.2, 1.1], offset: [0, 0.2, 0.85], rotation: [0, 0, Math.PI / 2], color: '#111827' },
];

/** Forklift (Factory life): chassis, counterweight, overhead guard, mast, forks and a loaded pallet. Faces +z. */
export const FORKLIFT_PARTS: Part[] = [
  { geo: 'box', args: [0.9, 0.42, 1.3], offset: [0, 0.38, -0.05], color: '#ffc20e', keep: true },
  { geo: 'box', args: [0.92, 0.36, 0.34], offset: [0, 0.5, -0.62], color: '#374151' },
  { geo: 'box', args: [0.5, 0.3, 0.5], offset: [0, 0.74, -0.15], color: '#111111', keep: true },
  { geo: 'box', args: [0.05, 0.85, 0.05], offset: [-0.4, 1.0, 0.25], color: '#374151' },
  { geo: 'box', args: [0.05, 0.85, 0.05], offset: [0.4, 1.0, 0.25], color: '#374151' },
  { geo: 'box', args: [0.05, 0.85, 0.05], offset: [-0.4, 1.0, -0.45], color: '#374151' },
  { geo: 'box', args: [0.05, 0.85, 0.05], offset: [0.4, 1.0, -0.45], color: '#374151' },
  { geo: 'box', args: [0.9, 0.05, 0.78], offset: [0, 1.44, -0.1], color: '#ffc20e', keep: true },
  { geo: 'box', args: [0.07, 1.6, 0.07], offset: [-0.3, 0.85, 0.64], color: '#4b5563' },
  { geo: 'box', args: [0.07, 1.6, 0.07], offset: [0.3, 0.85, 0.64], color: '#4b5563' },
  { geo: 'box', args: [0.1, 0.04, 0.8], offset: [-0.22, 0.32, 1.05], color: '#4b5563' },
  { geo: 'box', args: [0.1, 0.04, 0.8], offset: [0.22, 0.32, 1.05], color: '#4b5563' },
  { geo: 'box', args: [0.8, 0.1, 0.8], offset: [0, 0.39, 1.05], color: '#a16207' },
  { geo: 'box', args: [0.7, 0.5, 0.7], offset: [0, 0.69, 1.05], color: '#c9a77c' },
  { geo: 'cyl', args: [0.17, 0.17, 0.95], offset: [0, 0.17, 0.35], rotation: [0, 0, Math.PI / 2], color: '#111827' },
  { geo: 'cyl', args: [0.15, 0.15, 0.95], offset: [0, 0.15, -0.5], rotation: [0, 0, Math.PI / 2], color: '#111827' },
];

/** Machine carriage (Factory life): the moving tool head on top of each OT machine. */
export const CARRIAGE_PARTS: Part[] = [
  { geo: 'box', args: [0.34, 0.2, 0.62], offset: [0, 1.46, 0], color: '#374151' },
  { geo: 'cyl', args: [0.05, 0.05, 0.3], offset: [0, 1.25, 0.12], color: '#94a3b8' },
];

/** Conveyor carton. */
export const CARTON_PARTS: Part[] = [{ geo: 'box', args: [0.42, 0.32, 0.42], offset: [0, 0.16, 0], color: '#c9a77c' }];

// ---------------------------------------------------------------------------------------------------------------
// Detailed models, chosen per device by lib/factory/arrange.ts (name keywords + category). Origin at floor centre,
// facing +z (towards the viewer). Colours become greys (see toGrey) except `keep` parts: safety-yellow guards and
// trims, the only colour on plant besides status rings.
// ---------------------------------------------------------------------------------------------------------------

const Y = '#ffc20e';
const INK = '#151515';
const MID = '#4a4a4a';
const LIGHT = '#b8b8b8';
const WOOD = '#9c8a74';
const SCREEN = '#202a36';

const b = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, keep = false): Part => ({ geo: 'box', args: [w, h, d], offset: [x, y, z], color, ...(keep ? { keep } : {}) });
const c = (r: number, h: number, x: number, y: number, z: number, color: string, rTop = r, rot?: [number, number, number]): Part => ({ geo: 'cyl', args: [rTop, r, h], offset: [x, y, z], color, ...(rot ? { rotation: rot } : {}) });

function deskBase(w: number, d: number): Part[] {
  return [b(w, 0.05, d, 0, 0.74, 0, WOOD), b(0.05, 0.72, d - 0.1, -w / 2 + 0.06, 0.36, 0, MID), b(0.05, 0.72, d - 0.1, w / 2 - 0.06, 0.36, 0, MID), b(w - 0.2, 0.3, 0.03, 0, 0.55, -d / 2 + 0.05, MID)];
}
function chair(z: number): Part[] {
  return [c(0.26, 0.06, 0, 0.47, z, INK), b(0.44, 0.42, 0.06, 0, 0.74, z + 0.24, INK), c(0.035, 0.42, 0, 0.23, z, MID), c(0.22, 0.04, 0, 0.03, z, MID)];
}
function monitor(x: number, z: number, w = 0.62): Part[] {
  return [b(0.22, 0.02, 0.16, x, 0.775, z, INK), b(0.04, 0.2, 0.04, x, 0.87, z, INK), b(w, 0.38, 0.035, x, 1.13, z, INK), b(w - 0.06, 0.32, 0.01, x, 1.13, z + 0.02, SCREEN)];
}

export const MODELS: Record<ModelKey, Part[]> = {
  desktop: [...deskBase(1.4, 0.8), ...monitor(0, -0.2), b(0.45, 0.02, 0.15, 0, 0.775, 0.1, MID), b(0.2, 0.45, 0.42, 0.5, 0.225, -0.1, MID), ...chair(0.6)],
  laptopDesk: [...deskBase(1.2, 0.7), b(0.36, 0.02, 0.25, 0, 0.775, 0.02, LIGHT), b(0.36, 0.24, 0.015, 0, 0.9, -0.1, LIGHT), b(0.32, 0.2, 0.005, 0, 0.9, -0.09, SCREEN), ...chair(0.55)],
  workstation: [...deskBase(1.7, 0.9), ...monitor(-0.36, -0.22, 0.6), ...monitor(0.36, -0.22, 0.6), b(0.5, 0.02, 0.16, 0, 0.775, 0.12, MID), b(0.24, 0.52, 0.5, 0.65, 0.26, -0.1, INK), ...chair(0.65)],
  kiosk: [b(0.6, 0.05, 0.5, 0, 0.025, 0, MID), b(0.16, 1.0, 0.16, 0, 0.55, 0, MID), b(0.6, 0.06, 0.4, 0, 1.08, 0.05, LIGHT), b(0.56, 0.38, 0.04, 0, 1.38, -0.1, INK), b(0.5, 0.32, 0.01, 0, 1.38, -0.075, SCREEN), b(0.1, 0.06, 0.12, 0, 1.12, 0.32, Y, true)],
  till: [b(1.3, 0.95, 0.6, 0, 0.475, 0, LIGHT), b(1.32, 0.05, 0.62, 0, 0.97, 0, WOOD), b(0.36, 0.06, 0.3, -0.25, 1.03, 0, INK), b(0.32, 0.26, 0.03, -0.25, 1.2, -0.08, INK), b(0.28, 0.22, 0.01, -0.25, 1.2, -0.06, SCREEN), b(0.22, 0.1, 0.2, 0.3, 1.04, 0.05, MID)],
  printerPc: [...deskBase(1.8, 0.85), ...monitor(-0.4, -0.2), b(0.45, 0.02, 0.15, -0.4, 0.775, 0.1, MID), b(0.5, 0.3, 0.42, 0.45, 0.92, -0.05, LIGHT), b(0.36, 0.04, 0.2, 0.45, 1.09, 0.1, INK), b(0.3, 0.02, 0.14, 0.45, 0.8, 0.26, '#f2f2f2'), ...chair(0.62)],
  cncSaw: [
    b(4.2, 0.85, 1.8, 0, 0.425, 0, MID),
    b(4.25, 0.06, 1.85, 0, 0.88, 0, INK),
    b(3.6, 0.04, 1.2, -0.1, 0.92, 0, '#d9d2c4'),
    b(0.12, 1.0, 0.12, -1.9, 1.4, -0.95, Y, true),
    b(0.12, 1.0, 0.12, -1.9, 1.4, 0.95, Y, true),
    b(0.24, 0.24, 2.1, -1.9, 1.95, 0, Y, true),
    b(0.5, 0.45, 0.4, -1.9, 1.65, 0.1, INK),
    b(0.5, 1.5, 0.5, 2.25, 0.75, 0.6, LIGHT),
    b(0.38, 0.28, 0.03, 2.25, 1.25, 0.86, INK),
    b(0.32, 0.22, 0.01, 2.25, 1.25, 0.875, SCREEN),
    b(4.4, 0.04, 0.05, 0, 0.6, 1.0, Y, true),
  ],
  weldCell: [
    b(3.2, 0.06, 2.6, 0, 0.03, 0, MID),
    ...[-1.55, 1.55].flatMap((x) => [b(0.06, 1.8, 0.06, x, 0.9, -1.25, Y, true), b(0.06, 1.8, 0.06, x, 0.9, 1.25, Y, true)]),
    b(3.16, 0.05, 0.05, 0, 1.78, -1.25, Y, true),
    b(3.16, 0.05, 0.05, 0, 1.78, 1.25, Y, true),
    b(0.05, 0.05, 2.46, -1.55, 1.78, 0, Y, true),
    b(0.05, 0.05, 2.46, 1.55, 1.78, 0, Y, true),
    b(3.1, 1.6, 0.02, 0, 0.88, -1.24, '#3a4048'),
    b(1.4, 0.75, 0.9, 0.4, 0.375, 0, INK),
    b(1.5, 0.05, 1.0, 0.4, 0.77, 0, LIGHT),
    c(0.28, 0.4, -0.8, 0.2, 0, MID),
    b(0.2, 0.9, 0.2, -0.8, 0.85, 0, LIGHT),
    b(1.0, 0.16, 0.16, -0.35, 1.3, 0, LIGHT),
    b(0.12, 0.4, 0.12, 0.15, 1.12, 0, INK),
    b(0.5, 1.4, 0.4, 1.35, 0.7, 1.0, LIGHT),
    b(0.36, 0.26, 0.02, 1.35, 1.15, 1.21, SCREEN),
  ],
  oven: [
    b(4.6, 1.3, 1.4, 0, 0.85, 0, LIGHT),
    b(4.62, 0.06, 1.42, 0, 1.52, 0, INK),
    b(5.2, 0.12, 0.9, 0, 0.62, 0, INK),
    ...[-1.8, -0.6, 0.6, 1.8].map((x) => b(0.06, 0.3, 1.0, x, 0.05 + 0.15, 0, MID)),
    b(0.9, 0.5, 0.02, -1.4, 0.95, 0.71, SCREEN),
    b(0.9, 0.5, 0.02, 0.1, 0.95, 0.71, SCREEN),
    c(0.18, 0.5, 1.6, 1.8, -0.3, MID),
    b(0.5, 1.5, 0.45, 2.55, 0.75, 0.55, LIGHT),
    b(0.34, 0.24, 0.02, 2.55, 1.2, 0.785, SCREEN),
    b(4.62, 0.05, 0.03, 0, 0.3, 0.72, Y, true),
  ],
  mixer: [b(1.4, 0.7, 1.3, 0, 0.35, 0, LIGHT), c(0.48, 0.55, 0, 0.98, 0.1, '#d9d9d9', 0.52), b(0.4, 1.5, 0.4, -0.45, 1.1, -0.4, LIGHT), b(0.9, 0.28, 0.4, -0.05, 1.85, -0.25, LIGHT), b(0.45, 1.3, 0.35, 0.75, 0.65, 0.5, MID), b(0.3, 0.22, 0.02, 0.75, 1.05, 0.68, SCREEN), b(1.42, 0.04, 1.32, 0, 0.05, 0, Y, true)],
  machine: [
    b(2.2, 0.14, 1.4, 0, 0.07, 0, MID),
    b(1.8, 1.25, 1.2, -0.15, 0.77, 0, LIGHT),
    b(1.82, 0.08, 1.22, -0.15, 1.42, 0, INK),
    b(0.9, 0.5, 0.02, -0.35, 0.85, 0.61, SCREEN),
    b(0.14, 0.9, 0.04, 0.45, 0.85, 0.62, Y, true),
    b(0.42, 1.55, 0.6, 1.0, 0.78, 0.2, MID),
    b(0.3, 0.22, 0.02, 1.0, 1.15, 0.51, SCREEN),
    c(0.04, 0.4, 1.0, 1.75, 0.2, INK),
    c(0.07, 0.2, 1.0, 2.0, 0.2, '#e8e8e8'),
  ],
  rack: [b(0.8, 2.0, 0.8, 0, 1.0, 0, INK), b(0.7, 1.84, 0.02, 0, 1.0, 0.41, '#2c3138'), ...[0.6, 0.85, 1.1, 1.35, 1.6].map((y) => b(0.56, 0.08, 0.01, 0, y, 0.425, MID)), ...[0.6, 1.1, 1.6].map((y) => b(0.06, 0.03, 0.005, 0.22, y, 0.432, '#9fd8a8')), b(0.82, 0.04, 0.82, 0, 2.02, 0, Y, true), c(0.012, 0.35, 0.3, 2.2, 0.2, INK)],
  remoteBox: [b(0.5, 0.05, 0.4, 0, 0.025, 0, MID), c(0.04, 1.1, 0, 0.6, 0, MID), b(0.44, 0.34, 0.22, 0, 1.3, 0, LIGHT), b(0.08, 0.04, 0.005, -0.1, 1.33, 0.115, '#9fd8a8'), c(0.012, 0.32, 0.15, 1.62, 0, INK), c(0.012, 0.32, -0.15, 1.62, 0, INK), b(0.46, 0.04, 0.24, 0, 1.12, 0, Y, true)],
  tabletDock: [b(1.2, 0.05, 0.6, 0, 0.8, 0, WOOD), b(1.0, 0.75, 0.5, 0, 0.375, 0, MID), ...[-0.35, 0, 0.35].flatMap((x) => [b(0.26, 0.08, 0.14, x, 0.865, 0, INK), b(0.24, 0.32, 0.02, x, 1.05, -0.02, INK), b(0.2, 0.27, 0.005, x, 1.05, -0.005, SCREEN)])],
  handheldDock: [b(1.1, 0.05, 0.6, 0, 0.8, 0, WOOD), b(0.9, 0.75, 0.5, 0, 0.375, 0, MID), ...[-0.3, -0.1, 0.1, 0.3].flatMap((x) => [b(0.14, 0.08, 0.16, x, 0.865, 0, INK), b(0.08, 0.22, 0.05, x, 1.0, 0, '#3a3a3a')])],
  serviceMail: [b(1.4, 0.9, 0.08, 0, 0.6, 0, '#efefef'), b(1.3, 0.8, 0.02, 0, 0.6, 0.05, '#ffffff'), b(1.0, 0.04, 0.03, -0.2, 0.75, 0.07, MID, false), ...[0, 1].map((i) => b(0.72, 0.04, 0.03, 0.1, 0.6 - i * 0.12, 0.07, LIGHT)), b(1.5, 0.1, 0.5, 0, 0.05, 0, LIGHT)],
  serviceErp: [b(1.2, 1.5, 0.9, 0, 0.75, 0, INK), ...[0.3, 0.6, 0.9, 1.2].map((y) => b(1.1, 0.2, 0.02, 0, y, 0.46, '#2b2f35')), ...[0.3, 0.6, 0.9, 1.2].map((y) => b(0.12, 0.03, 0.005, 0.4, y, 0.472, '#9fd8a8')), b(1.22, 0.04, 0.92, 0, 1.52, 0, Y, true)],
  serviceWeb: [b(1.5, 0.95, 0.08, 0, 0.62, 0, INK), b(1.4, 0.85, 0.02, 0, 0.62, 0.05, '#e8e8e8'), b(1.4, 0.14, 0.025, 0, 0.98, 0.06, MID), ...[0, 1, 2].map((i) => b(0.36, 0.3, 0.025, -0.45 + i * 0.45, 0.62, 0.065, LIGHT)), b(1.6, 0.1, 0.5, 0, 0.05, 0, LIGHT)],
  service: [b(1.4, 1.0, 0.9, 0, 0.5, 0, LIGHT), b(1.42, 0.05, 0.92, 0, 1.02, 0, INK), b(1.0, 0.03, 0.01, 0, 0.6, 0.46, '#9fd8a8')],
  sensorPost: [c(0.18, 0.05, 0, 0.025, 0, MID, 0.16), c(0.04, 1.35, 0, 0.7, 0, MID), b(0.3, 0.22, 0.18, 0, 1.45, 0, '#e6e6e6'), b(0.14, 0.05, 0.01, 0, 1.47, 0.095, SCREEN), c(0.012, 0.3, 0.1, 1.7, 0, INK), b(0.32, 0.04, 0.2, 0, 1.33, 0, Y, true)],
  chillerSensor: [b(1.5, 1.9, 0.9, 0, 0.95, 0, '#e3e3e3'), b(0.02, 1.7, 0.6, 0.76, 0.95, 0.1, MID), b(1.4, 0.04, 0.02, 0, 1.6, 0.46, MID), b(0.26, 0.2, 0.08, -0.45, 1.4, 0.49, LIGHT), b(0.12, 0.05, 0.01, -0.45, 1.42, 0.535, SCREEN), b(1.52, 0.05, 0.92, 0, 1.92, 0, Y, true)],
};

export const PROPS: Record<PropKey, Part[]> = {
  officeDesk: [...deskBase(1.3, 0.7), ...monitor(0, -0.18, 0.5), ...chair(0.5)],
  filing: [b(0.5, 1.3, 0.6, 0, 0.65, 0, LIGHT), ...[0.35, 0.75, 1.15].map((y) => b(0.3, 0.03, 0.01, 0, y, 0.305, MID))],
  plant: [c(0.2, 0.4, 0, 0.2, 0, MID, 0.24), { geo: 'sphere', args: [0.36], offset: [0, 0.75, 0], color: '#5f7d5a', keep: true }],
  bench: [b(2.0, 0.06, 0.8, 0, 0.9, 0, WOOD), b(1.9, 0.86, 0.7, 0, 0.43, 0, MID), b(2.0, 0.9, 0.04, 0, 1.38, -0.38, LIGHT), b(0.5, 0.2, 0.3, -0.5, 1.03, -0.1, INK), b(0.3, 0.15, 0.2, 0.55, 1.0, 0.05, LIGHT)],
  toolCart: [b(0.7, 0.9, 0.5, 0, 0.5, 0, INK), ...[0.3, 0.55, 0.8].map((y) => b(0.66, 0.02, 0.01, 0, y, 0.255, Y, true)), c(0.05, 0.05, -0.3, 0.05, 0.2, MID), c(0.05, 0.05, 0.3, 0.05, 0.2, MID)],
  panelStack: [b(2.3, 0.12, 1.2, 0, 0.06, 0, WOOD), ...[0, 1, 2, 3, 4, 5].map((i) => b(2.2, 0.06, 1.15, 0, 0.15 + i * 0.065, 0, i % 2 ? '#d9d2c4' : '#cfc7b8'))],
  steelRack: [...[-1.4, 0, 1.4].map((x) => b(0.08, 1.4, 0.9, x, 0.7, 0, INK)), ...[0.5, 0.9, 1.3].map((y) => b(2.9, 0.06, 0.06, 0, y, 0.38, Y, true)), ...[0.55, 0.95].map((y) => b(2.8, 0.1, 0.5, 0, y, 0, LIGHT))],
  palletRack: [
    ...[-1.55, 0, 1.55].map((x) => b(0.08, 2.4, 1.0, x, 1.2, 0, INK)),
    ...[0.8, 1.6, 2.35].map((y) => b(3.2, 0.08, 0.08, 0, y, 0.48, Y, true)),
    ...[0.8, 1.6, 2.35].map((y) => b(3.2, 0.08, 0.08, 0, y, -0.48, Y, true)),
    ...[-0.78, 0.78].flatMap((x) => [b(1.2, 0.5, 0.9, x, 0.25, 0, '#c9bfae'), b(1.2, 0.55, 0.9, x, 1.12, 0, '#bfb4a2'), b(1.2, 0.45, 0.9, x, 1.88, 0, '#c9bfae')]),
  ],
  pallet: [b(1.2, 0.14, 1.0, 0, 0.07, 0, WOOD), b(1.1, 0.7, 0.9, 0, 0.5, 0, '#c9bfae'), b(1.12, 0.02, 0.92, 0, 0.6, 0, '#e3e3e3')],
  cabin: [b(3.0, 0.2, 2.4, 0, 0.1, 0, MID), b(2.9, 1.9, 2.3, 0, 1.15, 0, '#f0f0f0'), b(3.0, 0.1, 2.4, 0, 2.15, 0, INK), b(0.8, 1.6, 0.03, 0.8, 1.0, 1.165, MID), ...[-0.6].map((x) => b(1.0, 0.6, 0.03, x, 1.35, 1.165, SCREEN)), b(0.9, 0.12, 0.5, 0.8, 0.12, 1.45, MID), b(3.02, 0.06, 0.04, 0, 0.3, 1.18, Y, true)],
  fencePost: [b(0.08, 1.2, 0.08, 0, 0.6, 0, MID)],
};

/** Parked cars for the car park. */
export const CAR_PARTS: Part[] = [b(1.7, 0.55, 3.8, 0, 0.45, 0, '#7a7a7a'), b(1.5, 0.45, 2.0, 0, 0.95, -0.2, '#6a6a6a'), b(1.45, 0.38, 1.9, 0, 0.97, -0.2, SCREEN), ...[-1.3, 1.3].flatMap((z) => [c(0.3, 0.2, -0.8, 0.3, z, INK, 0.3, [0, 0, Math.PI / 2]), c(0.3, 0.2, 0.8, 0.3, z, INK, 0.3, [0, 0, Math.PI / 2])])];

/** Site gate: two posts and a yellow-and-black barrier arm. */
export const GATE_PARTS: Part[] = [b(0.3, 1.1, 0.3, 0, 0.55, 0, INK), b(0.12, 0.12, 3.6, 0, 1.0, 1.9, Y, true), ...[0.6, 1.4, 2.2, 3.0].map((z) => b(0.13, 0.13, 0.35, 0, 1.0, z, INK)), b(0.3, 1.1, 0.3, 0, 0.55, 3.9, INK)];

/** Hi-vis vest bands (reflective stripes) worn over the torso by people in production areas. */
export const VEST_PARTS: Part[] = [b(0.44, 0.05, 0.28, 0, 0.72, 0, '#f2f2f2', true), b(0.44, 0.05, 0.28, 0, 0.9, 0, '#f2f2f2', true)];
