/**
 * WCAG 2.2 AA contrast for the design tokens (safety-signage theme). Reads the tokens straight from
 * app/globals.css, so changing a colour there re-runs these checks. Text pairs need 4.5:1; borders, bars,
 * focus rings and status rings (non-text, SC 1.4.11) need 3:1.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PALETTE, STATE_COLOURS } from '@/components/factory/palette';

const css = readFileSync(path.join(__dirname, '../../app/globals.css'), 'utf8');

/** Custom properties declared directly in the first block that starts with `selector {`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block for ${selector}`);
  const body = css.slice(start + selector.length + 2, css.indexOf('}', start));
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]!] = m[2]!.trim();
  return vars;
}

function resolver(...layers: Record<string, string>[]) {
  const vars = Object.assign({}, ...layers) as Record<string, string>;
  const get = (name: string, depth = 0): string => {
    const v = vars[name];
    if (!v) throw new Error(`token --${name} is not defined`);
    const ref = /^var\(--([\w-]+)\)$/.exec(v);
    if (ref) return depth > 5 ? v : get(ref[1]!, depth + 1);
    if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`token --${name} is not a 6-digit hex colour: ${v}`);
    return v.toLowerCase();
  };
  return get;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(':root');
const dark = block(":root[data-theme='dark']");
const darkMedia = block(":root:not([data-theme='light'])");
const THEMES = { light: resolver(light), dark: resolver(light, dark) };

// [foreground, background] — text, 4.5:1
const TEXT: [string, string][] = [
  ...['bg', 'surface', 'surface-2', 'surface-3'].map((bg): [string, string] => ['fg', bg]),
  ...['bg', 'surface', 'surface-2', 'surface-3'].map((bg): [string, string] => ['muted', bg]),
  ['primary-fg', 'primary'],
  ['primary-fg', 'primary-hover'],
  ['primary-soft-fg', 'primary-soft'],
  ['brand-fg', 'brand'],
  ['brand-fg', 'brand-hover'],
  ['brand-muted', 'brand'],
  ['ink-fg', 'ink'],
  ['ink-muted', 'ink'],
  ...(['ok', 'warn', 'bad'] as const).flatMap((s): [string, string][] => [
    [`${s}-fg`, 'bg'],
    [`${s}-fg`, 'surface'],
    [`${s}-fg`, 'surface-2'],
    [`${s}-fg`, `${s}-soft`],
    [`${s}-on`, s],
  ]),
  ['fg', 'ok-soft'],
  ['fg', 'warn-soft'],
  ['fg', 'bad-soft'],
  ['flag-fg', 'flag'],
];

// Non-text, 3:1: control borders, bars and fills, focus ring
const NON_TEXT: [string, string][] = [
  ['border-strong', 'bg'],
  ['border-strong', 'surface'],
  ['primary-border', 'bg'],
  ['focus', 'bg'],
  ['focus', 'surface'],
  ['ok', 'bg'],
  ['warn', 'bg'],
  ['bad', 'bg'],
  ['ok', 'surface-2'],
  ['bad', 'surface-2'],
];

describe.each(Object.entries(THEMES))('%s theme tokens (WCAG 2.2 AA)', (_name, get) => {
  it.each(TEXT)('text --%s on --%s is at least 4.5:1', (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(4.5);
  });
  it.each(NON_TEXT)('--%s against --%s is at least 3:1', (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(3);
  });
  it('the focus ring shows against a yellow primary button', () => {
    // The ring is outside a 2px halo; the halo itself must stand out from the yellow too.
    expect(Math.max(contrast(get('focus'), get('primary')), contrast(get('focus-halo'), get('primary')))).toBeGreaterThanOrEqual(3);
  });
  it('orange warning is clearly different from the brand yellow', () => {
    // Hue distance, so the two never read as the same signal.
    const hue = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255) as [number, number, number];
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    expect(hue(get('brand')) - hue(get('warn'))).toBeGreaterThanOrEqual(15);
  });
});

describe('theme rules', () => {
  it('light mode never uses yellow as text on white', () => {
    const get = THEMES.light;
    const textTokens = ['fg', 'muted', 'ok-fg', 'warn-fg', 'bad-fg', 'primary-soft-fg', 'flag-fg'];
    for (const t of textTokens) expect(get(t), `--${t}`).not.toBe(get('brand'));
    expect(contrast(get('brand'), get('bg'))).toBeLessThan(3); // which is why yellow is a fill there, with black text
  });
  it('the brand palette is safety yellow, black and white', () => {
    expect(THEMES.light('brand')).toBe('#ffc20e');
    expect(THEMES.light('fg')).toBe('#111111');
    expect(THEMES.light('bg')).toBe('#ffffff');
    expect(THEMES.dark('bg')).toBe('#111111');
    expect(THEMES.dark('fg')).toBe('#ffffff');
  });
  it('the system-dark and toggled-dark blocks are identical', () => {
    expect(darkMedia).toEqual(dark);
  });
});

describe('signage bands', () => {
  it('black band (.on-ink): text, controls and focus pass', () => {
    const get = resolver(light, block('.on-ink'));
    for (const t of ['fg', 'muted']) for (const b of ['bg', 'surface', 'surface-2']) expect(contrast(get(t), get(b)), `${t}/${b}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('border-strong'), get('bg'))).toBeGreaterThanOrEqual(3);
    expect(contrast(get('focus'), get('bg'))).toBeGreaterThanOrEqual(3);
    // Current page in the header: yellow fill, black text
    expect(contrast(get('brand-fg'), get('brand'))).toBeGreaterThanOrEqual(4.5);
  });
  it('yellow band (.on-brand / light hero): text, buttons and focus pass', () => {
    const get = resolver(light, block('.on-brand'));
    for (const t of ['fg', 'muted']) expect(contrast(get(t), get('bg')), t).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('primary-fg'), get('primary'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('primary-fg'), get('primary-hover'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('border-strong'), get('bg'))).toBeGreaterThanOrEqual(3);
    expect(contrast(get('focus'), get('bg'))).toBeGreaterThanOrEqual(3);
    // White secondary buttons and the status table keep the light text tokens
    expect(contrast(get('fg'), get('surface'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('muted'), get('surface'))).toBeGreaterThanOrEqual(4.5);
  });
  it('the light hero rule matches .on-brand', () => {
    expect(block(":root[data-theme='light'] .hero-band")).toEqual(block('.on-brand'));
  });
});

describe('3D factory palette', () => {
  it.each(['light', 'dark'] as const)('%s: status rings stand out from the scene background (3:1)', (theme) => {
    for (const [state, col] of Object.entries(STATE_COLOURS)) expect(contrast(col, PALETTE[theme].bg), state).toBeGreaterThanOrEqual(3);
  });
  it.each(['light', 'dark'] as const)('%s: floor signage plates are legible (4.5:1)', (theme) => {
    const p = PALETTE[theme].plate;
    expect(contrast(p.fg, p.bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('status colours are never the brand yellow', () => {
    for (const col of Object.values(STATE_COLOURS)) expect(col.toLowerCase()).not.toBe('#ffc20e');
  });
});
