// Dev tool: frame rate while effects play (A6 worst path, Module C sample + tests) and whether rendering stops
// once they finish (render on demand). Usage: node scripts/dev/perf-fx.mjs <baseURL> [--gpu] [--uncapped]
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4173';
const gpu = process.argv.includes('--gpu');
const uncapped = process.argv.includes('--uncapped');
const args = gpu ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl', ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args });

async function measure(name, setup, play, secs) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // Factory life off: measure the effects themselves.
  await ctx.addInitScript(() => {
    try { localStorage.setItem('css-motion', JSON.stringify({ life: false })); } catch {}
    const w = window;
    w.__f = { frames: [], cur: 0 };
    const wrap = (proto) => { for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const o = proto[fn]; if (o) proto[fn] = function (...a) { w.__f.cur++; return o.apply(this, a); }; } };
    wrap(WebGLRenderingContext.prototype); if (window.WebGL2RenderingContext) wrap(WebGL2RenderingContext.prototype);
    const tick = (t) => { if (w.__f.cur) { w.__f.frames.push({ t, d: w.__f.cur }); w.__f.cur = 0; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const page = await ctx.newPage();
  await setup(page);
  await page.locator('[data-testid=fx-stage] canvas').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window.__f.frames = []));
  const t0 = Date.now();
  await play(page);
  await page.waitForTimeout(Math.max(0, secs * 1000 - (Date.now() - t0)));
  const f = await page.evaluate(() => window.__f.frames);
  const s = (Date.now() - t0) / 1000;
  const deltas = f.slice(1).map((x, i) => x.t - f[i].t).filter((d) => d < 200).sort((a, b) => a - b);
  const spikes = f.slice(1).map((x, i) => ({ at: +((x.t - f[0].t) / 1000).toFixed(2), ms: +(x.t - f[i].t).toFixed(0) })).filter((x) => x.ms > 50 && x.ms < 200);
  // After everything has finished (the assessor may still be walking for a few seconds), nothing should render.
  await page.waitForTimeout(4000);
  await page.evaluate(() => (window.__f.frames = []));
  await page.waitForTimeout(2000);
  const idle = await page.evaluate(() => window.__f.frames.length);
  await ctx.close();
  return { name, fpsWhilePlaying: +(f.length / s).toFixed(1), p95FrameMs: +(deltas[Math.floor(deltas.length * 0.95)] ?? 0).toFixed(1), worstFrameMs: +(deltas[deltas.length - 1] ?? 0).toFixed(1), maxDraws: Math.max(0, ...f.map((x) => x.d)), framesIn2sAfter: idle, spikes };
}

const rows = [];
rows.push(await measure('A6 worst path (spread, 6 screens lock, line stops)', async (p) => {
  await p.goto(base + '/awareness/A6/');
}, async (p) => {
  await p.getByRole('button', { name: 'Next step' }).click();
  await p.getByRole('button', { name: 'Check the order' }).click();
  await p.getByRole('button', { name: 'Next step' }).click();
  await p.getByRole('button', { name: /Try to fix it yourself/ }).click();
}, 16));
rows.push(await measure('Module C sample spotlight + external scan + test files', async (p) => {
  await p.goto(base + '/plus/assessment/');
  await p.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
}, async (p) => {
  await p.getByRole('button', { name: 'New sample' }).click();
  await p.waitForTimeout(7000);
  await p.getByRole('group', { name: 'Tests' }).getByRole('button', { name: /CEP-03/ }).click();
}, 12));
console.log(JSON.stringify({ renderer: gpu ? (uncapped ? 'GPU, vsync off' : 'GPU') : 'swiftshader (CPU)', rows }, null, 1));
await browser.close();
