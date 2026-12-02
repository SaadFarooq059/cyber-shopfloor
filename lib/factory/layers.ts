/**
 * Map layers shared by the 3D factory and the 2D floor plan. The factory page shows Areas, Devices and People by
 * default; connections appear when their layer is on, for whatever is selected, or while an effect is playing.
 */
export const LAYER_KEYS = ['areas', 'devices', 'people', 'network', 'suppliers', 'dataflows', 'scope', 'findings', 'sample', 'ce'] as const;
export type LayerKey = (typeof LAYER_KEYS)[number];
export type Layers = Record<LayerKey, boolean>;

export const LAYER_INFO: Record<LayerKey, { label: string; hint: string; group: 'site' | 'connections' | 'modules' }> = {
  areas: { label: 'Areas', hint: 'Floor areas and their names', group: 'site' },
  devices: { label: 'Devices', hint: 'Computers, machines, network kit and online services', group: 'site' },
  people: { label: 'People', hint: 'Who works where, by job title', group: 'site' },
  network: { label: 'Network', hint: 'Cabling from each device to the router, and out to the cloud and the internet', group: 'connections' },
  suppliers: { label: 'Suppliers', hint: 'Lines from each supplier van to the systems it can reach', group: 'connections' },
  dataflows: { label: 'Data flows', hint: 'Data moving along the network, and sensors reporting to the cloud', group: 'connections' },
  scope: { label: 'Scope (B1)', hint: 'Your Module B scope decisions: in, out or check', group: 'modules' },
  findings: { label: 'Findings (B2)', hint: 'Open Module B findings on each device', group: 'modules' },
  sample: { label: 'CE+ sample (C)', hint: 'Devices the Cyber Essentials Plus assessor sampled', group: 'modules' },
  ce: { label: 'CE controls', hint: 'Which of the five Cyber Essentials controls apply to every device, and their status', group: 'modules' },
};

/** The factory page's starting layers. */
export const DEFAULT_LAYERS: Layers = { areas: true, devices: true, people: true, network: false, suppliers: false, dataflows: false, scope: false, findings: false, sample: false, ce: false };

/** Everything a scene needs when no layer choice is given (the landing picture, module scenes). */
export const ALL_SITE_LAYERS: Layers = { ...DEFAULT_LAYERS, suppliers: true };

const KEY = 'css-factory-layers';

export function loadLayers(): Layers {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return DEFAULT_LAYERS;
    const parsed = JSON.parse(raw) as Partial<Layers>;
    return Object.fromEntries(LAYER_KEYS.map((k) => [k, typeof parsed[k] === 'boolean' ? parsed[k] : DEFAULT_LAYERS[k]])) as Layers;
  } catch {
    return DEFAULT_LAYERS;
  }
}

export function saveLayers(layers: Layers): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(layers));
  } catch {
    /* storage unavailable: layers reset next visit */
  }
}

/**
 * Should a connection be drawn, and how strongly? Full when its layer is on or it touches the selection; faded when
 * something else is selected and the layer is on; hidden otherwise.
 */
export function connectionVisibility(layerOn: boolean, touchesSelection: boolean, hasSelection: boolean, effectPlaying = false): 'full' | 'faded' | 'hidden' {
  if (touchesSelection || effectPlaying) return 'full';
  if (!layerOn) return 'hidden';
  return hasSelection ? 'faded' : 'full';
}
