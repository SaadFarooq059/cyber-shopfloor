// Dev tool: screenshots of full-screen mode, the Awareness scenarios A7–A16 and the built-in Danzell readiness sheet.
// Usage: node scripts/dev/v3-shots.mjs <baseURL> <outDir>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base = 'http://localhost:4173', out = 'v3-shots'] = process.argv.slice(2);
for (const d of ['fullscreen', 'scenarios', 'danzell']) fs.mkdirSync(path.join(out, d), { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function ctx(theme, viewport, opts = {}) {
  const c = await browser.newContext({ viewport, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: opts.motion ? 'no-preference' : 'reduce', ...(opts.mobile ? { isMobile: true, hasTouch: true } : {}) });
  await c.addInitScript((noFs) => {
    try {
      localStorage.setItem('css-tour-seen', '1');
    } catch {}
    if (noFs) Object.defineProperty(document, 'fullscreenEnabled', { get: () => false });
  }, !!opts.noFullscreenApi);
  return c;
}
const shot = (page, dir, name) => page.screenshot({ path: path.join(out, dir, `${name}.png`) });

// Full screen: the factory (light, dark), a phone (expanded fallback), a scenario, Module C.
for (const theme of ['light', 'dark']) {
  const c = await ctx(theme, { width: 1280, height: 720 });
  const page = await c.newPage();
  await page.goto(`${base}/company/?quality=high`);
  await page.waitForSelector('[data-testid="factory-3d"] canvas');
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await page.waitForTimeout(3500);
  await shot(page, 'fullscreen', `factory-1280-${theme}`);
  await page.getByRole('button', { name: 'Hide panel' }).click();
  await page.waitForTimeout(800);
  await shot(page, 'fullscreen', `factory-panel-hidden-1280-${theme}`);
  await c.close();
}
{
  const c = await ctx('light', { width: 375, height: 740 }, { mobile: true, noFullscreenApi: true });
  const page = await c.newPage();
  await page.goto(`${base}/company/?quality=high`);
  await page.waitForSelector('[data-testid="factory-3d"] canvas');
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await page.waitForTimeout(3500);
  await shot(page, 'fullscreen', 'factory-375-expanded-light');
  await c.close();
}
{
  const c = await ctx('light', { width: 1280, height: 720 });
  const page = await c.newPage();
  await page.goto(`${base}/awareness/A10/`);
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Hold the gate/ }).click();
  await page.waitForTimeout(4500);
  await shot(page, 'fullscreen', 'scenario-A10-1280-light');
  await page.goto(`${base}/plus/assessment/`);
  const begin = page.getByRole('button', { name: 'Let the assessor pick the sample' });
  if (await begin.isVisible()) await begin.click();
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await page.waitForTimeout(3500);
  await shot(page, 'fullscreen', 'module-c-1280-light');
  await c.close();
}

// Scenarios: the Awareness page by track, and the opening screen of each new scenario.
for (const theme of ['light', 'dark']) {
  const c = await ctx(theme, { width: 1280, height: 900 });
  const page = await c.newPage();
  await page.goto(`${base}/awareness/`);
  await page.waitForSelector('[data-track]');
  await page.screenshot({ path: path.join(out, 'scenarios', `awareness-tracks-1280-${theme}.png`), fullPage: true });
  if (theme === 'light') {
    for (let i = 7; i <= 16; i++) {
      await page.goto(`${base}/awareness/A${i}/`);
      await page.waitForTimeout(2500);
      await shot(page, 'scenarios', `A${i}-1280-light`);
    }
  }
  await c.close();
}
{
  const c = await ctx('light', { width: 375, height: 740 }, { mobile: true });
  const page = await c.newPage();
  await page.goto(`${base}/awareness/A7/`);
  await page.waitForTimeout(1500);
  await shot(page, 'scenarios', 'A7-375-light');
  await c.close();
}

// Danzell readiness sheet: the top (flags), section A6, a phone.
for (const theme of ['light', 'dark']) {
  const c = await ctx(theme, { width: 1280, height: 900 });
  const page = await c.newPage();
  await page.goto(`${base}/danzell/`);
  await page.waitForSelector('[data-testid="dz-check"]');
  await page.getByRole('region', { name: 'Check these first' }).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -70));
  await shot(page, 'danzell', `flags-1280-${theme}`);
  await page.locator('[data-section="securityUpdates"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -70));
  await shot(page, 'danzell', `A6-1280-${theme}`);
  await c.close();
}
{
  const c = await ctx('light', { width: 375, height: 740 }, { mobile: true });
  const page = await c.newPage();
  await page.goto(`${base}/danzell/`);
  await page.waitForSelector('[data-testid="dz-check"]');
  await page.locator('#chk-su-os-14').scrollIntoViewIfNeeded();
  await shot(page, 'danzell', 'check-375-light');
  await c.close();
}
await browser.close();
console.log('screenshots written to', out);
