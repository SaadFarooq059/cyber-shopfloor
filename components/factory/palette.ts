/**
 * Factory palette (3D, SVG still and 2D plan). Mirrors the tokens in app/globals.css: factory safety signage.
 *  - White / light grey walls and floors (dark floors in dark mode); black and dark grey machines and structures.
 *  - Safety-yellow floor markings (aisle lines and zone boundaries), yellow-and-black hazard stripes round OT
 *    machinery, yellow forklift, black-and-yellow floor signage plates.
 *  - Status rings and effects use the status colours (red ▲, orange ◆, green ✓), never the brand yellow.
 */
import type { RoleKey, ZoneType } from '@/lib/schema/common';
import type { AssetState } from '@/lib/engine/progress';

export type Theme = 'light' | 'dark';

export type FactoryPalette = {
  bg: string;
  ground: string;
  slab: string;
  wall: string;
  wallTop: string;
  /** Painted floor markings: zone boundaries and the main aisle */
  walkway: string;
  edge: string;
  zone: Record<ZoneType, string>;
  cloudDeck: string;
  post: string;
  select: string;
  link: string;
  /** Painted cable routes on the floor */
  cable: string;
  plate: { bg: string; fg: string; border: string };
  hazard: [string, string];
  /** Site context: grass, verge, yard concrete, road, road markings, sky gradient (top, horizon) */
  grass: string;
  verge: string;
  yard: string;
  road: string;
  roadLine: string;
  sky: [string, string];
};

export const SAFETY_YELLOW = '#ffc20e';
export const SIGN_BLACK = '#111111';

export const PALETTE: Record<Theme, FactoryPalette> = {
  light: {
    bg: '#ffffff',
    ground: '#ececec',
    slab: '#d4d4d4',
    wall: '#fbfbfb',
    wallTop: '#b5b5b5',
    walkway: SAFETY_YELLOW,
    edge: '#1a1a1a',
    zone: { office: '#f4f4f4', engineering: '#efefef', production: '#e8e8e8', stores: '#ececec', cloud: '#f2f2f2', field: '#dfe3dc' },
    cloudDeck: '#e2e2e2',
    post: '#7a7a7a',
    select: SIGN_BLACK,
    link: '#6e6e6e',
    cable: '#2b2b2b',
    plate: { bg: SAFETY_YELLOW, fg: SIGN_BLACK, border: SIGN_BLACK },
    hazard: [SAFETY_YELLOW, SIGN_BLACK],
    grass: '#d3dfc8',
    verge: '#bccdab',
    yard: '#e4e4e1',
    road: '#55585b',
    roadLine: '#ffffff',
    sky: ['#c9d8ea', '#f5f6f7'],
  },
  dark: {
    bg: '#111111',
    ground: '#151515',
    slab: '#222222',
    wall: '#3a3a3a',
    wallTop: '#4d4d4d',
    walkway: SAFETY_YELLOW,
    edge: '#000000',
    zone: { office: '#262626', engineering: '#292929', production: '#2c2c2c', stores: '#272727', cloud: '#252525', field: '#25291f' },
    cloudDeck: '#333333',
    post: '#5a5a5a',
    select: '#ffffff',
    link: '#8c8c8c',
    cable: '#c4c4c4',
    plate: { bg: SIGN_BLACK, fg: SAFETY_YELLOW, border: SAFETY_YELLOW },
    hazard: [SAFETY_YELLOW, SIGN_BLACK],
    grass: '#182016',
    verge: '#202a1c',
    yard: '#1f1f1f',
    road: '#0e0e0e',
    roadLine: '#b3b3b3',
    sky: ['#04060a', '#1a1c20'],
  },
};

/** Status colours: the same in both themes so they read the same on a projector. Orange (not yellow) is warning. */
export const STATE_COLOURS: Record<AssetState, string> = {
  compromised: '#d0021b',
  atRisk: '#f06d0a',
  fixed: '#2b7a2f',
};

/** Shapes for status (never colour alone): ▲ alarm, ◆ warning, ✓ verified. */
export const STATE_MARK: Record<AssetState, string> = { compromised: '▲', atRisk: '◆', fixed: '✓' };

/** Map any model colour to a grey of similar lightness, so equipment reads as neutral plant (dark grey machines). */
export function toGrey(hex: string, lo = 0.14, hi = 0.48): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const v = Math.round((lo + l * (hi - lo)) * 255);
  const c = (x: number) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0');
  return `#${c(v)}${c(v)}${c(v)}`;
}

/** People are told apart by the list and labels, not colour: roles get different greys. */
export const ROLE_GREYS: Record<RoleKey, string> = { allStaff: '#9e9e9e', operator: '#6b6b6b', engineer: '#c4c4c4', manager: '#4a4a4a' };

/** The cloud pictogram: white with a black border (light), light grey with a yellow border (dark); its tiles. */
export type CloudColours = { body: string; rim: string; tileBg: string; tileInk: string; tileBorder: string };
export const CLOUD_COLOURS: Record<'light' | 'dark', CloudColours> = {
  light: { body: '#ffffff', rim: SIGN_BLACK, tileBg: '#ffffff', tileInk: SIGN_BLACK, tileBorder: SIGN_BLACK },
  dark: { body: '#d2d2d2', rim: SAFETY_YELLOW, tileBg: SIGN_BLACK, tileInk: '#f2f2f2', tileBorder: SAFETY_YELLOW },
};
