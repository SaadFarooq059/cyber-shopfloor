/**
 * Low-poly models built from simple geometry (SPEC §16). No downloaded models, textures or fonts.
 * Each model is a list of parts (colours are mapped to dark greys in geometry.ts, so plant reads as black/grey machinery; `keep` parts stay as given); Factory3D merges a model's parts into ONE geometry with vertex
 * colours and draws every asset of that category with one instanced draw call.
 */
import type { AssetCategory } from '@/lib/schema/common';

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
