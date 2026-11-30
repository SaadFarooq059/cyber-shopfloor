// Dev tool: screenshots of the cloud zone (3D and 2D, light and dark, 1280×720 and 375px) for design reviews.
// Usage: node scripts/dev/cloud-shots.mjs <baseURL> <outDir>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base = 'http://localhost:4173', out = 'cloud-shots'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });

const seed = (companyId) => ({ state: { companyId, learnerName: '', view: null, playlist: [], byCompany: {} }, version: 2 });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const settle = (page, ms = 1500) => page.waitForTimeout(ms);

async function shoot(companyId, theme, viewport, sizeName) {
  const ctx = await browser.newContext({ viewport, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await ctx.addInitScript((s) => {
    try {
      localStorage.setItem('css-progress-v1', JSON.stringify(s));
      localStorage.setItem('css-tour-seen', '1');
    } catch {}
  }, seed(companyId));
  const page = await ctx.newPage();
  await page.goto(`${base}/company/?quality=high`);
  await page.waitForLoadState('networkidle');
  const name = (view, what) => path.join(out, `${companyId}-${view}-${what}-${sizeName}-${theme}.png`);
  const canvas = page.getByTestId('factory-canvas');
  const top = () => canvas.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
  for (const view of ['3d', '2d']) {
    await page.getByRole('button', { name: view === '3d' ? '3D view' : 'Floor plan (2D)' }).click();
    await settle(page, view === '3d' ? 4000 : 800);
    await page.getByRole('button', { name: 'Show whole site' }).click();
    await top();
    await settle(page);
    await canvas.screenshot({ path: name(view, 'overview') });
    const network = page.getByRole('group', { name: 'Layers' }).getByRole('checkbox', { name: /^Network/ });
    await network.check();
    await settle(page);
    await canvas.screenshot({ path: name(view, 'network') });
    await network.uncheck();
    if (sizeName !== '1280') continue;
    await page.locator('nav[aria-label="Factory contents"] > ul > li > button', { hasText: /cloud/i }).first().click();
    await top();
    await settle(page, view === '3d' ? 2000 : 600);
    await canvas.screenshot({ path: name(view, 'cloud-zone') });
  }
  await ctx.close();
}

for (const theme of ['light', 'dark']) {
  for (const c of ['yorvale', 'kestrelby']) await shoot(c, theme, { width: 1280, height: 720 }, '1280');
  await shoot('yorvale', theme, { width: 375, height: 760 }, '375');
}
await browser.close();
console.log('cloud screenshots written to', out);
