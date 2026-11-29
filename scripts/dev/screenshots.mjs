// Dev tool: screenshots of every page at 1280×720 and 375px, light and dark, with seeded progress.
// Usage: node scripts/dev/screenshots.mjs <baseURL> <outDir> [--quick]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base = 'http://localhost:4173', out = 'screenshots', flag] = process.argv.slice(2);
const quick = flag === '--quick';
// --main: the main pages only (used for theme before/after comparisons)
const MAIN = ['home', 'company', 'awareness', 'a1-email', 'a1-feedback', 'a4-hmi', 'essentials', 'b1-scope', 'b2-controls', 'debrief', 'plus', 'plus-assessment', 'my-company', 'resources', 'about'];
const main = flag === '--main';
fs.mkdirSync(out, { recursive: true });

const seed = {
  state: {
    companyId: 'yorvale', learnerName: 'Alex Example', view: null, playlist: [],
    byCompany: {
      yorvale: {
        awareness: {
          A1: { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }, { type: 'next' }, { type: 'choose', choiceId: 'c5' }], flagTags: { s1: { f1: 'unusual', f2: 'urgent' } }, completedAt: '2026-11-23T10:00:00Z' },
          A4: { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c4' }, { type: 'next' }, { type: 'next' }, { type: 'choose', choiceId: 'c7' }], flagTags: {}, completedAt: '2026-11-23T10:10:00Z' },
          A6: { actions: [{ type: 'next' }, { type: 'sequence', order: ['stop', 'preserve', 'report', 'explain'] }, { type: 'choose', choiceId: 'c1' }], flagTags: {}, completedAt: '2026-11-23T10:20:00Z' },
        },
        scope: { 'a-finance-pc': 'in', 'a-cnc-saw': 'advice', 'a-weld-plc': 'out', 'a-erp': 'in' },
        fixes: { 'a-finance-pc/f-fin-admin': 'x1', 'a-office-router/f-router-default': 'x1', 'a-m365/f-mfa': 'x2', 'a-sales-laptops/f-sales-av': 'x2' },
        questionnaire: { 'q-scope': { personId: 'p-chris', evidence: ['ev-inventory'] }, 'q-declaration': { personId: 'p-chris', evidence: ['ev-assumption'] } },
        sheets: {},
      },
    },
  },
  version: 2,
};

const pages = [
  ['home', '/'], ['company', '/company/'], ['awareness', '/awareness/'],
  ['a1-email', '/awareness/A1/'], ['a4-hmi', '/awareness/A4/'], ['a5-phone', '/awareness/A5/'],
  ['a2-chat', '/awareness/A2/', async (p) => p.getByRole('button', { name: 'Next step' }).click()],
  ['a1-feedback', '/awareness/A1/', async (p) => { await p.getByRole('button', { name: 'Next step' }).click(); await p.getByRole('button', { name: /Reply to the email/ }).click(); }],
  ['a6-sequence', '/awareness/A6/', async (p) => p.getByRole('button', { name: 'Next step' }).click()],
  ['essentials', '/essentials/'], ['b1-scope', '/essentials/scope/'], ['b2-controls', '/essentials/controls/'],
  ['b3-questionnaire', '/essentials/questionnaire/'], ['sheet-awareness', '/action-sheet/'], ['sheet-essentials', '/action-sheet/?v=essentials'],
  ['debrief', '/debrief/'], ['facilitator', '/facilitator/'],
  ['presenter', '/facilitator/', async (p) => { await p.getByRole('button', { name: 'Start session' }).click(); await p.keyboard.press('ArrowRight'); }],
  ['about', '/about/'],
  ['plus', '/plus/'], ['plus-prepare', '/plus/prepare/'], ['plus-assessment', '/plus/assessment/'], ['plus-retest', '/plus/retest/'],
  ['my-company', '/my-company/'], ['readiness', '/my-company/readiness/'], ['resources', '/resources/'], ['danzell', '/danzell/'], ['report', '/report/'],
];
const sizes = [['1280', { width: 1280, height: 720 }], ['375', { width: 375, height: 740 }]];
const themes = quick && !main ? ['light'] : ['light', 'dark'];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [sizeName, viewport] of sizes) {
  for (const theme of themes) {
    const ctx = await browser.newContext({ viewport, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.addInitScript((s) => { try { localStorage.setItem('css-progress-v1', JSON.stringify(s)); } catch {} }, seed);
    const page = await ctx.newPage();
    for (const [name, url, act] of pages) {
      if (main && !MAIN.includes(name)) continue;
      if (quick && !['home', 'company', 'a1-email', 'a1-feedback', 'b2-controls', 'debrief'].includes(name)) continue;
      await page.goto(base + url);
      await page.waitForLoadState('networkidle');
      if (act) await act(page);
      await page.waitForTimeout(name === 'company' || name === 'home' ? 3500 : 400);
      await page.screenshot({ path: path.join(out, `${name}-${sizeName}-${theme}.png`) });
    }
    await ctx.close();
  }
}
await browser.close();
console.log('screenshots written to', out);
