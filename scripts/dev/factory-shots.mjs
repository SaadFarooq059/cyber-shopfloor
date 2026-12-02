// Dev tool: screenshots of the factory page (3D and 2D, whole site and each zone, light and dark) for design reviews.
// Usage: node scripts/dev/factory-shots.mjs <baseURL> <outDir> [--quick]
// With a "Layers" panel on the page, it also captures every layer switched on.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base = 'http://localhost:4173', out = 'factory-shots', flag] = process.argv.slice(2);
const quick = flag === '--quick';
fs.mkdirSync(out, { recursive: true });

const seed = (companyId) => ({
  state: {
    companyId, learnerName: '', view: null, playlist: [],
    byCompany: {
      yorvale: {
        awareness: {
          A1: { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }, { type: 'next' }, { type: 'choose', choiceId: 'c5' }], flagTags: {}, completedAt: '2026-11-23T10:00:00Z' },
          A4: { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c4' }, { type: 'next' }, { type: 'next' }, { type: 'choose', choiceId: 'c7' }], flagTags: {}, completedAt: '2026-11-23T10:10:00Z' },
        },
        scope: { 'a-finance-pc': 'in', 'a-cnc-saw': 'advice', 'a-weld-plc': 'out', 'a-erp': 'in' }, fixes: { 'a-office-router/f-router-default': 'x1' }, questionnaire: {}, sheets: {},
      },
    },
  },
  version: 2,
});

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
  for (const view of ['3d', '2d']) {
    await page.getByRole('button', { name: view === '3d' ? '3D view' : 'Floor plan (2D)' }).click();
    await settle(page, view === '3d' ? 4000 : 800);
    await page.getByRole('button', { name: 'Show whole site' }).click();
    await settle(page);
    await canvas.screenshot({ path: name(view, 'overview') });
    const layers = page.getByRole('group', { name: 'Layers' });
    if (await layers.count()) {
      const boxes = layers.getByRole('checkbox');
      const n = await boxes.count();
      const before = [];
      for (let i = 0; i < n; i++) before.push((await boxes.nth(i).isChecked()) || !(await boxes.nth(i).isEnabled()));
      for (let i = 0; i < n; i++) if (!before[i]) await boxes.nth(i).check();
      await settle(page);
      await canvas.screenshot({ path: name(view, 'layers-all') });
      for (let i = 0; i < n; i++) if (!before[i]) await boxes.nth(i).uncheck();
    }
    if (quick || companyId !== 'yorvale' || sizeName !== '1280') continue;
    const zones = page.locator('nav[aria-label="Factory contents"] > ul > li > button');
    const count = await zones.count();
    for (let i = 0; i < count; i++) {
      await zones.nth(i).click();
      // Clicking the list scrolls the page: bring the picture back under the sticky header.
      await canvas.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
      await settle(page, view === '3d' ? 1500 : 500);
      await canvas.screenshot({ path: name(view, `zone${String(i + 1).padStart(2, '0')}`) });
    }
  }
  await ctx.close();
}

for (const theme of ['light', 'dark']) {
  await shoot('yorvale', theme, { width: 1280, height: 800 }, '1280');
  if (!quick) {
    await shoot('kestrelby', theme, { width: 1280, height: 800 }, '1280');
    await shoot('yorvale', theme, { width: 375, height: 760 }, '375');
  }
}
await browser.close();
console.log('factory screenshots written to', out);
