// Dev tool: screenshots of the design-direction style tiles in docs/design/tiles.
// Usage: npx serve . -l 4174, then node scripts/dev/style-tiles.mjs [a,b,c]
import { chromium } from '@playwright/test';
const [ids = 'a,b,c'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of ids.split(',')) for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('console', m => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', e => errs.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('http://localhost:4174')) errs.push('EXTERNAL ' + r.url()); });
  await page.goto(`http://localhost:4174/docs/design/tiles/tile-${id}.html`);
  await page.waitForSelector('[data-ready]', { timeout: 20000 }).catch(() => errs.push('no ready'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/design/tile-${id}-${theme}.png`, fullPage: true });
  if (errs.length) console.log(id, theme, errs);
  await ctx.close();
}
await browser.close();
