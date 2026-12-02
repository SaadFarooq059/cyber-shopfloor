// Dev tool: drives the 3D view (orbit, zoom, select, a context loss) under CPU throttling and logs every view
// and quality change, to reproduce "3D switches to 2D by itself". Usage: node scripts/dev/repro-view.mjs <url> [seconds]
import { chromium } from '@playwright/test';
const [base = 'http://localhost:3000', secs = '40'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { localStorage.setItem('css-tour-seen', '1'); } catch {} });
const page = await ctx.newPage();
page.on('console', (m) => { const t = m.text(); if (t.includes('[factory]')) console.log('  log:', t); });
const cdp = await ctx.newCDPSession(page);
await page.goto(`${base}/company/?quality=high`);
await page.waitForSelector('[data-testid="factory-3d"] canvas', { timeout: 60000 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
const state = () => page.evaluate(() => ({ is3d: !!document.querySelector('[data-testid="factory-3d"]'), q: document.querySelector('[data-testid="factory-3d"]')?.getAttribute('data-quality') ?? null, life: document.querySelector('[data-testid="factory-3d"]')?.getAttribute('data-life') ?? null }));
let last = JSON.stringify(await state());
console.log(0, last);
const box = await page.getByTestId('factory-canvas').boundingBox();
const t0 = Date.now();
while (Date.now() - t0 < Number(secs) * 1000) {
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 200, cy + 30, { steps: 10 }); await page.mouse.up();
  await page.mouse.wheel(0, Math.random() > 0.5 ? 300 : -300);
  await page.waitForTimeout(800);
  const s = JSON.stringify(await state());
  if (s !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1), s); last = s; }
}
// Then leave it alone (sustained slow frames with nothing moving): quality may step down, the view must stay 3D.
const t1 = Date.now();
while (Date.now() - t1 < 25000) {
  await page.waitForTimeout(1000);
  const s = JSON.stringify(await state());
  if (s !== last) { console.log('idle', ((Date.now() - t1) / 1000).toFixed(1), s); last = s; }
}
// A lost context the browser restores: the view must come back in 3D.
await page.evaluate(() => {
  const c = document.querySelector('[data-testid="factory-3d"] canvas');
  const gl = c?.getContext('webgl2') ?? c?.getContext('webgl');
  const ext = gl?.getExtension('WEBGL_lose_context');
  ext?.loseContext();
  setTimeout(() => ext?.restoreContext(), 800);
});
await page.waitForTimeout(5000);
console.log('after context loss', JSON.stringify(await state()));
console.log('end', last);
await b.close();
