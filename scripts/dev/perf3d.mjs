// Dev tool: measures the 3D factory from outside the app (no app code needed).
// Counts WebGL draw calls per rendered frame, frames rendered while idle, and frames rendered per second
// during a continuous camera orbit. Usage: [QUALITY=high|low] node scripts/dev/perf3d.mjs <baseURL> [--gpu] [--uncapped]
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4173';
const gpu = process.argv.includes('--gpu');
const uncapped = process.argv.includes('--uncapped');
const browser = await chromium.launch({ args: gpu ? ['--enable-gpu', '--ignore-gpu-blocklist', ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.addInitScript(() => {
  const w = window;
  w.__perf = { draws: 0, frames: [], current: 0, programs: new Set() };
  const wrap = (proto) => {
    for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const orig = proto[fn];
      if (!orig) continue;
      proto[fn] = function (...a) { w.__perf.current++; return orig.apply(this, a); };
    }
  };
  wrap(WebGLRenderingContext.prototype);
  if (window.WebGL2RenderingContext) wrap(WebGL2RenderingContext.prototype);
  const tick = (t) => { if (w.__perf.current) { w.__perf.frames.push({ t, draws: w.__perf.current }); w.__perf.current = 0; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const t0 = Date.now();
// QUALITY=high|low forces the 3D quality level (?quality=…); otherwise the app chooses.
const query = [process.env.F3D ? `f3d=${process.env.F3D}` : '', process.env.QUALITY ? `quality=${process.env.QUALITY}` : ''].filter(Boolean).join('&');
await page.goto(base + '/company/' + (query ? `?${query}` : ''));
await page.locator('canvas').first().waitFor({ timeout: 20000 });
await page.waitForFunction(() => window.__perf.frames.length > 0, null, { timeout: 20000 });
const firstFrameMs = Date.now() - t0;
await page.waitForTimeout(2500);
const settled = await page.evaluate(() => { const f = window.__perf.frames; return { frames: f.length, drawsPerFrame: f[f.length - 1].draws }; });
// Idle: count frames rendered over 2s with no interaction.
await page.evaluate(() => (window.__perf.frames = []));
await page.waitForTimeout(2000);
const idleFrames = await page.evaluate(() => window.__perf.frames.length);
// Orbit: drag across the canvas for ~3s.
const box = await page.locator('canvas').first().boundingBox();
await page.evaluate(() => (window.__perf.frames = []));
const start = Date.now();
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
await page.mouse.down();
for (let i = 0; i < 120; i++) { await page.mouse.move(box.x + box.width * (0.3 + 0.4 * Math.sin(i / 20)), box.y + box.height * 0.5, { steps: 1 }); await page.waitForTimeout(16); }
await page.mouse.up();
const secs = (Date.now() - start) / 1000;
const orbit = await page.evaluate(() => window.__perf.frames);
const fps = orbit.length / secs;
const deltas = orbit.slice(1).map((f, i) => f.t - orbit[i].t).sort((a, b) => a - b);
const p95 = deltas[Math.floor(deltas.length * 0.95)] ?? 0;
console.log(JSON.stringify({ renderer: gpu ? (uncapped ? 'GPU, vsync off' : 'GPU') : 'swiftshader (CPU)', firstFrameMs, drawsPerFrame: settled.drawsPerFrame, idleFramesIn2s: idleFrames, orbitFps: +fps.toFixed(1), orbitP95FrameMs: +p95.toFixed(1), orbitMaxDraws: Math.max(...orbit.map((f) => f.draws)) }, null, 1));
await browser.close();
