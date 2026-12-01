// Dev tool: screenshots of "Which Cyber Essentials controls apply?" (shop-floor PC, router, cloud service, CNC machine,
// and the CE controls layer in 3D and 2D) for design reviews.
// Usage: node scripts/dev/ce-shots.mjs <baseURL> <outDir>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base = 'http://localhost:4173', out = 'docs/design/ce-controls'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });

const seed = { state: { companyId: 'yorvale', learnerName: '', view: null, playlist: [], byCompany: {} }, version: 2 };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (page, ms) => page.waitForTimeout(ms);

async function context(theme, viewport) {
  const ctx = await browser.newContext({ viewport, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await ctx.addInitScript((s) => {
    try {
      localStorage.setItem('css-progress-v1', JSON.stringify(s));
      localStorage.setItem('css-tour-seen', '1');
    } catch {}
  }, seed);
  const page = await ctx.newPage();
  await page.goto(`${base}/company/?quality=high`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: '3D view' }).click();
  await wait(page, 4000);
  return { ctx, page };
}

const toCanvas = (page) => page.getByTestId('factory-canvas').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60));

for (const theme of ['light', 'dark']) {
  const { ctx, page } = await context(theme, { width: 1280, height: 900 });
  for (const [file, name] of [
    ['shopfloor-pc', /^Shop-floor work order PC/],
    ['router', /^Office internet router/],
    ['cloud-erp', /^ERP/],
    ['cnc-machine', /^CNC panel saw controller/],
  ]) {
    await page.getByTestId('factory-list').getByRole('button', { name }).click();
    await wait(page, 2500);
    await toCanvas(page);
    // Inspector column: bring the controls section to the top of its scroll area.
    await page.getByTestId('ce-controls').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await toCanvas(page);
    await wait(page, 600);
    await page.screenshot({ path: path.join(out, `${file}-1280-${theme}.png`) });
  }
  // CE controls layer on, whole site, 3D and 2D.
  await page.getByRole('button', { name: 'Show whole site' }).click();
  await page.getByRole('group', { name: 'Layers' }).getByRole('checkbox', { name: /^CE controls/ }).check();
  await wait(page, 3000);
  await toCanvas(page);
  await page.getByTestId('factory-canvas').screenshot({ path: path.join(out, `layer-3d-1280-${theme}.png`) });
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  await wait(page, 1200);
  await toCanvas(page);
  await page.getByTestId('factory-canvas').screenshot({ path: path.join(out, `layer-2d-1280-${theme}.png`) });
  await page.getByRole('button', { name: '3D view' }).click();
  await ctx.close();
}

// Phone: the inspector section for the shop-floor PC, and trainer view.
{
  const { ctx, page } = await context('light', { width: 375, height: 760 });
  await page.getByTestId('factory-list').getByRole('button', { name: /^Shop-floor work order PC/ }).click();
  await wait(page, 1500);
  const section = page.getByTestId('ce-controls');
  await section.screenshot({ path: path.join(out, 'shopfloor-pc-section-375-light.png') });
  await section.getByRole('button', { name: 'Trainer view' }).click();
  await page.locator('body').press('c');
  await wait(page, 400);
  await section.screenshot({ path: path.join(out, 'trainer-view-375-light.png') });
  await section.getByRole('button', { name: 'Trainer view' }).click();
  await ctx.close();
}
await browser.close();
console.log('CE controls screenshots written to', out);
